# 深入前端: 飞书文档-Markdown 导出的两段式管线

## 纲要

- **为什么不直接写 Markdown 序列化器**：块的渲染逻辑已经在 `toExternalHTML` 里了，再写一遍就是两份事实
- **第一段：块到外部 HTML**：`DOMSerializer.fromSchema` 加四处刻意的结构差异
- **列表的两种身份**：`numberedListItem` 与 `bulletListItem` 走不同的包装集合
- **第二段：HTML 到 Markdown**：unified 的五段管线，每一段解决一个具体不兼容
- **removeUnderlines 的索引修正**：`splice` 之后 `i` 为什么要跟着改
- **addSpacesToCheckboxes 的倒序遍历**：为什么正着遍历会漏
- **同步约束**：`cleanHTMLToMarkdown` 为什么必须是同步函数，以及 ESM 单例的由来
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

导出 Markdown 这件事，直觉做法是写一个递归函数：遍历块，按类型拼字符串。标题拼 `#`，列表拼 `-`，代码块拼三个反引号。

这条路走不通，原因不在难度而在重复。每个块类型都已经有一份渲染逻辑，叫 `toExternalHTML`，它负责把块变成 HTML。这份逻辑要处理 props、要处理嵌套、要处理行内样式。如果 Markdown 导出再写一遍，两份逻辑就开始漂移：HTML 导出加了新属性，Markdown 导出忘了加；Markdown 导出修了某个转义，HTML 导出还是旧的。

所以这一层选择了管线：块先变成 HTML（复用已有逻辑），HTML 再变成 Markdown（交给成熟的转换工具）。两段各有明确输入输出，中间那一层 HTML 是唯一的事实。

本篇拆这两段，以及中间那两个必须自己写的 rehype 插件。

代码摘录会省掉类型名与文件名的命名空间前缀（统一写成 `DocEditor`），逻辑与仓库一致。

## 为什么不直接写 Markdown 序列化器

除了重复，还有第二个原因：Markdown 的表达能力比 HTML 弱，转换是**有损**的。有损转换的关键不是「怎么输出」，而是「哪些信息必须提前处理掉」。

举个例子。Markdown 没有下划线语法。如果块里有一段 `<u>重要</u>`，转成 Markdown 时如果直接丢掉 `<u>` 标签但保留文字，看起来没问题；但如果用了某个转换库，它可能输出 `<u>重要</u>` 这样的原始 HTML 片段混在 Markdown 里。后者在支持内联 HTML 的渲染器里还能显示，在纯 Markdown 环境里就是一堆标签。

这类决策没法在「块 → Markdown」这一层统一处理，因为它依赖 HTML 的结构。先把块变成 HTML，再针对 HTML 做几处有损预处理，最后交给通用转换器，每个决策都在它该在的层次上。

第三个原因更实际：`toExternalHTML` 已经被复制功能用着了。复制时写的 `text/html` 就是它产出的。导出 Markdown 复用同一条路径，意味着「复制出去的内容」和「导出下来的文件」结构一致，不会出现「复制粘贴层级对、导出文件层级错」这种问题。

## 第一段：块到外部 HTML

```typescript
// packages/core/src/api/exporters/html/externalHTMLExporter.ts
export const createExternalHTMLExporter = <BSchema extends BlockSchema, I extends InlineContentSchema, S extends StyleSchema>(
    schema: Schema,
    editor: DocEditor<BSchema, I, S>
) => {
    const serializer = DOMSerializer.fromSchema(schema)

    return {
        exportBlocks: (blocks: PartialBlock<BSchema, I, S>[], options: { document?: Document }) => {
            const html = serializeBlocksExternalHTML(
                editor,
                blocks,
                serializer,
                new Set<string>(['numberedListItem']),
                new Set<string>(['bulletListItem', 'checkListItem']),
                options
            )
            const div = document.createElement('div')
            div.append(html)
            return div.innerHTML
        },

        exportInlineContent: (inlineContent: InlineContent<I, S>[], options: { document?: Document }) => {
            const domFragment = serializeInlineContentExternalHTML(editor, inlineContent as any, serializer, options)

            const parent = document.createElement('div')
            parent.append(domFragment.cloneNode(true))

            return parent.innerHTML
        },
    }
}
```

`DOMSerializer.fromSchema(schema)` 是 ProseMirror 提供的通用序列化器，它按 schema 里每个节点的 `toDOM` 规则输出 HTML。这一步不需要项目自己写任何代码，因为 `toDOM` 已经在节点定义里了。

关键在 `serializeBlocksExternalHTML` 的四个参数之后那两个 `Set`：一个是 `orderedListTypes`（有序），一个是 `unorderedListTypes`（无序）。它们告诉序列化器「哪些块类型应该被包进 `<ol>` 或 `<ul>`」。

上面的注释把「外部 HTML 与编辑器内部 HTML 的差别」列清楚了，四条：

```
1. It doesn't include the `blockGroup` and `blockContainer` wrappers meaning
   that nesting is not preserved for non-list-item blocks.
2. `li` items in the output HTML are wrapped in `ul` or `ol` elements.
3. While nesting for list items is preserved, other types of blocks nested
   inside a list are un-nested and a new list is created after them.
4. The HTML is wrapped in a single `div` element.
```

第一条最重要。编辑器内部的 HTML 是三层结构：`blockGroup > blockContainer > blockContent`。这三层是为了「每个块可以被独立选中、拖动、加手柄」而存在的，对外部读者毫无意义。外部 HTML 直接输出 `blockContent`，于是嵌套的非列表块会平掉。

第二条和第三条是一对：列表项要包 `<ul>`，但列表里嵌了别的块（比如列表项下面挂一个代码块），那个块要被提出来放在列表之后。这是因为 HTML 的 `<ul>` 只允许 `<li>` 子元素，代码块放进去是非法的。

第四条是包装：外面套一个 `div`，因为 `innerHTML` 需要一个容器。

这四处差别不是「简化」，而是「从编辑器模型到通用 HTML 模型的必要投影」。投影一定丢信息，所以注释里紧跟一句：`This also means that data is likely to be lost when converting back to original blocks`。这句话是给后续维护者的警告：不要指望 `blocks → HTML → blocks` 是无损的。

```mermaid
graph LR
    A["块数组<br/>PartialBlock[]"] -->|"toExternalHTML"| B["DOMFragment"]
    B -->|"orderedListTypes<br/>unorderedListTypes"| C["带 ul/ol 的 HTML"]
    C -->|"套 div 取 innerHTML"| D["外部 HTML 字符串"]
    D -->|"rehypeParse"| E["HAST 树"]
    E -->|"removeUnderlines"| F["无 u 标签的树"]
    F -->|"addSpacesToCheckboxes"| G["checkbox 后带空格的树"]
    G -->|"rehypeRemark + remarkGfm"| H["MDAST 树"]
    H -->|"remarkStringify"| I["Markdown 字符串"]
```

图里从 A 到 D 是第一段，D 到 I 是第二段。中间那三个变换节点（parse、两个插件）是第二段里项目自己写的部分。

## 第二段：HTML 到 Markdown

```typescript
// packages/core/src/api/exporters/markdown/markdownExporter.ts
export function cleanHTMLToMarkdown(cleanHTMLString: string) {
    const deps = esmDependencies

    if (!deps) {
        throw new Error('cleanHTMLToMarkdown requires ESM dependencies to be initialized')
    }

    const markdownString = deps.unified
        .unified()
        .use(deps.rehypeParse.default, { fragment: true })
        .use(removeUnderlines)
        .use(addSpacesToCheckboxes)
        .use(deps.rehypeRemark.default)
        .use(deps.remarkGfm.default)
        .use(deps.remarkStringify.default, {
            handlers: { text: node => node.value },
        })
        .processSync(cleanHTMLString)

    return markdownString.value as string
}
```

unified 的管线是「插件按顺序串联，每一步处理同一种语法树」。这里串了六步，分三个相位：

**相位一：HTML 到 HAST。**

```typescript
.use(deps.rehypeParse.default, { fragment: true })
```

`rehype-parse` 把 HTML 字符串解析成 HAST（HTML 抽象语法树）。`fragment: true` 表示「输入是片段不是完整文档」，否则解析器会补 `<html>`、`<head>`、`<body>`，输出里就多出一堆包装。

**相位二：HAST 上的两个修补。**

```typescript
.use(removeUnderlines)
.use(addSpacesToCheckboxes)
```

这两个不是第三方库，是项目自己写的。它们必须在 HAST 阶段跑，因为要改的是标签结构（删 `<u>`、改 `<p>` 为 `<span>`），到了 MDAST 阶段标签已经变成语义节点，改不动了。

**相位三：HAST 到 MDAST 到字符串。**

```typescript
.use(deps.rehypeRemark.default)
.use(deps.remarkGfm.default)
.use(deps.remarkStringify.default, {
    handlers: { text: node => node.value },
})
```

`rehype-remark` 负责 HAST 到 MDAST 的转换，这是整个管线里唯一「跨语法」的一步，也是最容易丢信息的一步。`remark-gfm` 给 MDAST 加 GFM 扩展（表格、删除线、任务列表）。`remark-stringify` 把 MDAST 序列化成 Markdown 文本。

最后那个 `handlers: { text: node => node.value }` 是覆盖默认的文本处理器。默认处理器会对文本里的特殊字符做转义（`*`、`_`、`[` 这些），覆盖成直接输出 `node.value` 等于关掉转义。

为什么要关？因为在 `rehype-remark` 之后，文本节点的内容已经是从 HTML 文本里还原出来的原样文字，如果再做一次 Markdown 转义，`a * b` 会变成 `a \* b`，读者看到的是反斜杠而不是乘号。这个取舍的代价是：如果原文本里本来就有 `*` 被当作强调标记，序列化后可能被误解析。项目选了「少转义」，因为它面向的场景是「导出给人读」，不是「导出给机器再解析」。

关掉转义还有一个具体后果：GFM 表格的单元格靠管道符分隔，行内出现裸管道符时序列化器不会补反斜杠，这一行会被多切出一列，表格结构随之错位。也就是说，表格能不能保真，取决于单元格里有没有需要转义的字符。

## removeUnderlines 的索引修正

这个插件做的事情一句话能说完：删掉所有 `<u>` 标签，把子节点提上来。但实现里有一处容易被写错的地方：

```typescript
export function removeUnderlines() {
    const removeUnderlinesHelper = (tree: HASTParent) => {
        let numChildElements = tree.children.length

        for (let i = 0; i < numChildElements; i++) {
            const node = tree.children[i]

            if (node.type === 'element') {
                removeUnderlinesHelper(node)

                if ((node as HASTElement).tagName === 'u') {
                    if (node.children.length > 0) {
                        tree.children.splice(i, 1, ...node.children)

                        const numElementsAdded = node.children.length - 1
                        numChildElements += numElementsAdded
                        i += numElementsAdded
                    } else {
                        tree.children.splice(i, 1)

                        numChildElements--
                        i--
                    }
                }
            }
        }
    }

    return removeUnderlinesHelper
}
```

三处细节：

**`numChildElements` 是缓存的长度，不是 `tree.children.length`。** 因为循环内部会改 `children`，每轮重新读长度会让循环条件失效（要么提前结束，要么无限循环）。缓存一份，手动维护。

**替换分支里 `i += numElementsAdded`。** `splice(i, 1, ...children)` 用 N 个子节点换掉 1 个 `<u>`，数组长度净增 `N - 1`。如果不把 `i` 往后推这么多，下一次循环会去处理刚插进来的第一个子节点，而这个子节点已经被 `removeUnderlinesHelper(node)` 递归处理过了，重复处理会浪费，更糟的是如果子节点里还有 `<u>`，会重复展开。

**删除空 `<u>` 分支里 `i--`。** 删掉一个元素后，后面的元素整体前移一位，`i` 不减就会跳过下一个。这里配合 `numChildElements--` 让循环条件同步收缩。

这两个分支的修正方向相反，是一个典型的「就地修改数组时索引要按修改类型调整」的问题。写错了不会崩，只会漏删或者重复处理，输出结果看起来「差不多对」，很难发现。

递归调用 `removeUnderlinesHelper(node)` 在判断 `tagName === 'u'` 之前，这个顺序是正确的：先处理子树，再处理当前节点。如果反过来，先摘掉 `<u>` 再递归，子节点已经被提到父层，递归就处理不到它们了。

## addSpacesToCheckboxes 的倒序遍历

```typescript
export function addSpacesToCheckboxes() {
    const deps = esmDependencies

    if (!deps) {
        throw new Error('addSpacesToCheckboxes requires ESM dependencies to be initialized')
    }

    const helper = (tree: HASTParent) => {
        if (tree.children && 'length' in tree.children && tree.children.length) {
            for (let i = tree.children.length - 1; i >= 0; i--) {
                const child = tree.children[i]

                // 先递归子树，再处理当前层，顺序与 removeUnderlines 一致
                if (child.type === 'element') {
                    helper(child as HASTParent)
                }

                const nextChild = i + 1 < tree.children.length ? tree.children[i + 1] : undefined

                if (
                    child.type === 'element' &&
                    child.tagName === 'input' &&
                    child.properties?.type === 'checkbox' &&
                    nextChild?.type === 'element' &&
                    nextChild.tagName === 'p'
                ) {
                    // Converts paragraph to span, otherwise remark will think it needs
                    // to be a block and insert a line break before the text.
                    const span: HASTElement = {
                        type: 'element',
                        tagName: 'span',
                        properties: {},
                        children: nextChild.children,
                    }

                    // 在 checkbox 与 span 之间补一个空格文本节点
                    tree.children.splice(i + 1, 1, { type: 'text', value: ' ' }, span)
                }
            }
        }
    }

    return helper
}
```

要解决的问题：任务列表块在 HTML 里是「一个 checkbox 输入框，后面跟一段文字」。转成 Markdown 时需要 `- [ ] 文字`，方括号和文字之间必须有空格。`remark` 在转换时不会自动补空格，于是输出变成 `- [ ]文字`，渲染器认不出来。

修法是：把紧跟 checkbox 的那个 `<p>` 改成 `<span>`，并在两者之间插入一个空格文本节点。为什么改 `<p>` 为 `<span>`？注释里写了原因：如果保留 `<p>`，`remark` 会认为这是「一个块级元素跟在行内元素后面」，于是输出换行，checkbox 和文字被拆到两行，Markdown 语法又破了。

倒序遍历（`i--`）的理由：插件要在 `children` 里插入节点，正序遍历时插入会让后续索引偏移，容易漏处理或者重复处理。倒着走，每次修改只影响已经处理过的位置。

函数末尾那句 `return helper` 也不能漏。unified 取的是插件工厂的返回值当 transformer，工厂要是返回 `undefined`，这一环在管线里就是空的，文本原样透传，`- [ ]文字` 的问题依旧。

这个插件还有一处 `'length' in tree.children` 的判断。HAST 的 `Parent` 类型里，`children` 可能是数组也可能是别的东西（比如 `Root` 的 `children` 是数组，而某些节点的 children 允许是字符串）。这个判断是类型窄化，运行时几乎总是真。

## 同步约束

`cleanHTMLToMarkdown` 是同步函数，源码里写了一行注释解释：

```typescript
// Needs to be sync because it's used in drag handler event (SideMenuPlugin)
// Ideally, call `await initializeESMDependencies()` before calling this function
```

拖拽手柄时，`dragstart` 事件里要立刻把选中块转成 Markdown 写进 `dataTransfer`。浏览器的事件处理器是同步的，`dataTransfer` 在事件回调返回后就不能再写。所以整条转换链必须同步完成。

但 unified 那一套依赖里有几个是纯 ESM 包，不能同步 `import`（在 CJS 环境里）。解决方案是把它们提前加载好，放进一个模块级变量：

```typescript
// packages/core/src/util/esmDependencies.ts
// some dependencies only export as ESM modules. This makes them incompatible with Node CJS.
// To work around this, we load these dependencies as dynamic imports in a function that initializes them.

export let esmDependencies:
    | undefined
    | {
          rehypeParse: typeof import('rehype-parse')
          rehypeStringify: typeof import('rehype-stringify')
          unified: typeof import('unified')
          // ...
      }

export async function initializeESMDependencies() {
    if (esmDependencies) {
        return esmDependencies
    }
    const vals = await Promise.all([
        import('rehype-parse'),
        import('rehype-stringify'),
        import('unified'),
        // ...
    ])

    esmDependencies = {
        rehypeParse: vals[0],
        // ...
    }

    return esmDependencies
}
```

`Promise.all` 并行加载十个包，加载完塞进模块级变量。之后所有需要同步调用的地方直接读 `esmDependencies`。

这个设计的代价是：**调用方必须先 await 一次初始化**。如果忘了，`cleanHTMLToMarkdown` 会抛 `cleanHTMLToMarkdown requires ESM dependencies to be initialized`。`blocksToMarkdown` 就是正确的写法：

```typescript
export async function blocksToMarkdown<...>(blocks, schema, editor, options): Promise<string> {
    await initializeESMDependencies()
    const exporter = createExternalHTMLExporter(schema, editor)
    const externalHTML = exporter.exportBlocks(blocks, options)

    return cleanHTMLToMarkdown(externalHTML)
}
```

先 `await` 初始化，再走两段管线。`SideMenuPlugin` 的构造函数里也调了一次 `initializeESMDependencies()`（不 await），是为了在用户真正开始拖拽之前就把依赖加载好，把首次拖拽的延迟藏进初始化阶段。

模块级可变状态带来一个副作用：这个包在同一个进程里只能有一份依赖实例。在多文档、多编辑器的场景下这不是问题（依赖是无状态的），但在测试里要注意，`esmDependencies` 一旦被赋值就不会重置，测试之间会互相影响。

## 保真度边界

这一段管线一定会丢东西，列清楚比含糊好：

| 信息 | 是否保留 | 原因 |
|---|---|---|
| 块 id | 丢 | `toExternalHTML` 不输出 `data-id`，Markdown 也没有承载位置 |
| 块嵌套（非列表） | 丢 | 外部 HTML 不包 `blockGroup`，层级没有容器表达 |
| 列表嵌套 | 保留 | 靠 `<ul>` 嵌套保留，`remark` 认得 |
| 下划线 | 丢 | Markdown 无此语法，插件主动删除 `<u>` |
| 文字颜色 | 丢 | Markdown 无行内颜色语法 |
| 背景色 | 丢 | 同上 |
| 对齐 | 部分丢 | 段落对齐无语法，表格对齐保留（GFM） |
| 代码块语言 | 保留 | `<pre><code class="language-x">` 会转成围栏的语言标识 |
| 任务列表勾选态 | 保留 | checkbox 的 `checked` 属性转成 `[x]` |
| 表格 | 条件保留 | GFM 表格语法能接住行列；但单元格内的管道符与换行要按 GFM 规则转义，本管线关掉了文本转义，含裸管道符的行会多切一列。合并单元格不支持（GFM 也没有） |

这张表的用法是：当用户问「为什么导出的文件里颜色没了」，答案不是「bug」，是「Markdown 没这个语法」。判断标准是「目标格式有没有对应表达」，不是「源文档有没有这个信息」。

## API 速览

### blocksToMarkdown

- 所属模块：`packages/core/src/api/exporters/markdown/markdownExporter.ts`
- 签名：`blocksToMarkdown(blocks: PartialBlock[], schema: Schema, editor, options: { document?: Document }): Promise<string>`
- 语义：先 await 初始化 ESM 依赖，再走两段管线

```typescript
const md = await blocksToMarkdown(editor.document, pmSchema, editor, {})
```

### cleanHTMLToMarkdown

- 所属模块：同上
- 签名：`cleanHTMLToMarkdown(cleanHTMLString: string): string`
- 前置条件：`esmDependencies` 已初始化，否则抛错；函数本身是同步的

```typescript
await initializeESMDependencies()
const md = cleanHTMLToMarkdown('<h1>标题</h1>')
```

### createExternalHTMLExporter

- 所属模块：`packages/core/src/api/exporters/html/externalHTMLExporter.ts`
- 签名：`createExternalHTMLExporter(schema, editor): { exportBlocks, exportInlineContent }`
- 语义：`exportBlocks` 输出带 `ul/ol` 的干净 HTML，`exportInlineContent` 只导出行内

```typescript
const exporter = createExternalHTMLExporter(pmSchema, editor)
const html = exporter.exportBlocks(editor.document, {})
```

### initializeESMDependencies

- 所属模块：`packages/core/src/util/esmDependencies.ts`
- 签名：`initializeESMDependencies(): Promise<Deps>`，幂等
- 语义：并行加载十个 ESM 包，写入模块级变量供同步路径使用

```typescript
await initializeESMDependencies()
```

### removeUnderlines / addSpacesToCheckboxes

- 所属模块：`packages/core/src/api/exporters/markdown/`
- 签名：`() => (tree: HASTParent) => void`
- 语义：rehype 插件工厂，在 HAST 阶段修改标签结构

```typescript
unified().use(rehypeParse).use(removeUnderlines).use(addSpacesToCheckboxes)
```

### DOMSerializer.fromSchema

- 所属库：`prosemirror-model`
- 签名：`DOMSerializer.fromSchema(schema: Schema): DOMSerializer`
- 语义：按 schema 的 `toDOM` 规则序列化节点

```typescript
const serializer = DOMSerializer.fromSchema(schema)
```

## Demo 简单示例

这个示例手写一个最小的 HTML 到 Markdown 转换器，包含两个真实难点：删 `<u>` 时的索引修正，以及 checkbox 后补空格。你可以把索引修正删掉，看输出怎么坏掉。

### 运行说明

保存为 `markdown-pipeline-demo.html`，浏览器打开。左侧是可编辑的 HTML 源码，右侧是转换后的 Markdown。点「转换」按钮。代码里用 `DOMParser` 把 HTML 解析成 DOM（相当于 HAST），然后做两次结构变换，最后按标签映射成 Markdown。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>HTML 到 Markdown 的两段式管线</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; }
    .wrap { display: flex; gap: 16px; }
    textarea { width: 100%; height: 320px; font-family: ui-monospace, monospace; font-size: 13px; padding: 8px; }
    pre { background: #fafafa; border: 1px solid #e3e3e3; padding: 10px; height: 320px; overflow: auto; white-space: pre-wrap; font-size: 13px; }
    .pane { flex: 1; }
    button { padding: 6px 12px; margin-bottom: 8px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="pane">
      <button id="run">转换</button>
      <textarea id="src"><h1>标题</h1>
<p>一段带<u>下划线</u>和<strong>加粗</strong>的文字。</p>
<ul>
  <li>第一项</li>
  <li>第二项<u>带下划线</u></li>
</ul>
<p><input type="checkbox" checked> 已完成的任务</p>
<p><input type="checkbox"> 未完成的任务</p></textarea>
    </div>
    <div class="pane">
      <pre id="out"></pre>
    </div>
  </div>

  <script>
    // 第一步：删 <u>，把子节点提上来
    // fixIndex 为 false 时故意不做索引修正，用来观察输出差异
    function liftUnderlines(root, fixIndex = true) {
      let len = root.children.length
      for (let i = 0; i < len; i++) {
        const node = root.children[i]
        if (node.nodeType !== 1) continue

        liftUnderlines(node, fixIndex)

        if (node.tagName === 'U') {
          if (node.children.length > 0) {
            const kids = [...node.children]
            node.replaceWith(...kids)
            const added = kids.length - 1
            if (fixIndex) {
              len += added
              i += added
            }
          } else {
            node.remove()
            if (fixIndex) {
              len--
              i--
            }
          }
        }
      }
    }

    // 第二步：checkbox 后面的 <p> 改成 <span>，并补一个空格
    function spaceCheckboxes(root) {
      for (let i = root.children.length - 1; i >= 0; i--) {
        const node = root.children[i]
        if (node.nodeType !== 1) continue
        spaceCheckboxes(node)
        const next = node.nextElementSibling
        if (node.tagName === 'INPUT' && node.type === 'checkbox' && next && next.tagName === 'P') {
          const span = document.createElement('span')
          span.innerHTML = next.innerHTML
          next.replaceWith(span)
          const space = document.createTextNode(' ')
          span.before(space)
        }
      }
    }

    // 第三步：按标签映射成 Markdown
    function toMarkdown(root) {
      const FENCE = String.fromCharCode(96).repeat(3)
      const lines = []

      const inline = (node) => {
        if (node.nodeType === 3) return node.nodeValue
        if (node.nodeType !== 1) return ''
        const tag = node.tagName
        const inner = [...node.childNodes].map(inline).join('')
        if (tag === 'STRONG' || tag === 'B') return '**' + inner + '**'
        if (tag === 'EM' || tag === 'I') return '*' + inner + '*'
        if (tag === 'CODE') return '`' + inner + '`'
        if (tag === 'INPUT' && node.type === 'checkbox') return node.checked ? '[x]' : '[ ]'
        if (tag === 'A') return '[' + inner + '](' + node.getAttribute('href') + ')'
        return inner
      }

      const walk = (parent) => {
        for (const node of parent.children) {
          const tag = node.tagName
          if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
            lines.push('#'.repeat(Number(tag[1])) + ' ' + inline(node).trim())
          } else if (tag === 'P') {
            const text = inline(node).trim()
            if (text.startsWith('[') && (node.querySelector('input[type=checkbox]'))) {
              lines.push('- ' + text)
            } else if (text) {
              lines.push(text)
            }
          } else if (tag === 'UL' || tag === 'OL') {
            let n = 1
            for (const li of node.children) {
              if (li.tagName !== 'LI') continue
              const marker = tag === 'OL' ? (n++) + '.' : '-'
              lines.push(marker + ' ' + inline(li).trim())
            }
          } else if (tag === 'PRE') {
            const code = node.querySelector('code')
            const lang = code && code.className.replace(/^language-/, '')
            lines.push(FENCE + (lang || ''))
            lines.push((code || node).textContent.replace(/\n$/, ''))
            lines.push(FENCE)
          } else {
            walk(node)
          }
        }
      }

      walk(root)
      return lines.filter(l => l !== undefined).join('\n\n').replace(new RegExp('\\n\\n' + FENCE, 'g'), '\n' + FENCE)
    }

    function run() {
      const src = document.getElementById('src').value
      const dom = new DOMParser().parseFromString(src, 'text/html')
      const root = dom.body
      const fix = !document.getElementById('run').dataset.nofix

      liftUnderlines(root, fix)
      spaceCheckboxes(root)
      document.getElementById('out').textContent = toMarkdown(root)
    }

    document.getElementById('run').onclick = run
    // 想看不修索引的效果，把这行注释去掉
    // document.getElementById('run').dataset.nofix = '1'

    run()
  </script>
</body>
</html>
```

### 代码说明

`liftUnderlines` 是 `removeUnderlines` 的 DOM 版。`node.replaceWith(...kids)` 对应 `splice(i, 1, ...children)`，`len` 与 `i` 的调整逻辑一模一样。把 `fix` 传 `false`，第二个 `<li>` 里的下划线不会被展开，因为 `i` 跳过了刚插入的节点。

`spaceCheckboxes` 用倒序加 `nextElementSibling`，比源码的 `children[i + 1]` 写法更直观，语义一致：找到 checkbox 后面紧跟的 `<p>`，改成 `<span>`，并在前面插一个空格文本节点。

`toMarkdown` 里每个标签的处理对应 `rehype-remark` 的一个 handler。真实实现有一整套 handler，这里只留了六个，足够看到「结构变换在 Markdown 序列化之前」这个关键点。

### 技术点总结

- 有损转换要先在源结构上做减法，再交给通用转换器。
- 就地修改数组时索引必须跟着修改类型调整，替换与删除方向相反。
- 序列化前的结构差异（`<p>` 与 `<span>`）会直接影响输出语法。

## 项目难点与解决方案

### 核心难点

- **两份事实的风险**：块的渲染逻辑只能有一份，否则 HTML 导出与 Markdown 导出会漂移。
- **有损投影**：外部 HTML 必须去掉容器包装，嵌套信息一定丢。
- **列表边界**：`<ul>` 只允许 `<li>`，列表里的非列表块必须提出来。
- **标签结构修补**：下划线与 checkbox 的问题只能在 HAST 阶段修，晚了改不动。
- **索引修正**：就地改数组时替换与删除的索引调整方向相反。
- **同步约束**：拖拽事件里必须同步完成转换，而依赖是 ESM。

### 解决方案

- 复用 `toExternalHTML` 作为唯一渲染逻辑，Markdown 导出走「块 → HTML → Markdown」两段。
- 在注释里显式列出四处结构差异与「往返有损」的警告。
- 用 `orderedListTypes` / `unorderedListTypes` 两个集合声明列表包装规则。
- 写两个 rehype 插件在 HAST 阶段修补结构。
- 用 `numChildElements` 缓存长度，替换时 `i += added`，删除时 `i--`。
- 用模块级 `esmDependencies` 加一次异步初始化，换取后续同步调用。

### 广度

覆盖块序列化、HTML 投影、HAST 变换、MDAST 转换、文本序列化、模块加载六个环节，向上支撑导出与复制，向下依赖 schema 的 `toDOM` 定义。

### 深度

细节集中在几处：为什么不能直接写 Markdown 序列化器、外部 HTML 的四条差异各自丢了什么、`removeUnderlines` 两个分支的索引方向、`<p>` 改 `<span>` 的必要性、`handlers.text` 覆盖默认转义的取舍、`esmDependencies` 的幂等与副作用。

### 复杂度

- **层次复杂度**：块模型、HTML、HAST、MDAST、Markdown 五层，每层有自己的约束。
- **有损复杂度**：十项信息里六项会丢，判断标准是目标格式有无对应语法。
- **时序复杂度**：异步初始化与同步调用混用，调用方漏 await 就抛错。

## 面试考点精讲

### 题目一：为什么 Markdown 导出要经过 HTML 中转，而不是直接从块序列化

**【标准答案】**
> 块的渲染逻辑只能存在一份，Markdown 导出复用 `toExternalHTML` 之后，中间那层 HTML 就是整条链唯一的事实源。

① **单一渲染源**：每个块类型的 HTML 形态已经由 `toExternalHTML` 定义，里面包含 props 展开、嵌套处理和行内样式。如果再写一个递归拼字符串的序列化器，等于把同一份知识实现两遍。两份实现必然漂移：HTML 侧加了新属性，Markdown 侧忘记加；Markdown 侧修了某个转义，HTML 侧还是旧逻辑。这类漂移不抛错，只会在某天表现为复制出去层级正确、导出文件层级错位。

② **有损决策要落在正确的层**：Markdown 的表达能力弱于 HTML，转换必然有损。真正难的不是怎么输出，而是哪些信息必须提前处理掉。下划线 `u` 标签要删、紧跟 checkbox 的 `p` 要改成 `span`，这两个修补都依赖 HTML 的标签结构。在「块 → Markdown」这一层根本看不见标签，无从判断，必须先有 HTML。

③ **通用转换器承担长尾**：HTML 到 Markdown 这一段交给 unified 生态，`rehypeParse` 负责解析成 HAST，`rehypeRemark` 负责唯一的跨语法转换，`remarkGfm` 补表格与任务列表，`remarkStringify` 负责文本序列化。这些库处理过的边界情况远多于自研序列化器，项目自己只需要补 `removeUnderlines` 和 `addSpacesToCheckboxes` 两个针对性插件。

④ **代价是多一次序列化与解析**：块先被 `DOMSerializer.fromSchema` 序列化成 DOMFragment，取 `innerHTML` 变成字符串，再被 `rehypeParse` 解析回树。一往一返有性能开销。这笔开销换的是逻辑唯一性与转换质量。反过来选直接序列化，省下的只是一次解析，付出的是两套渲染逻辑长期同步的成本，在块类型持续增加的项目里不划算。

**【机制串联】**
`blocksToMarkdown` 先 `await initializeESMDependencies()` → `createExternalHTMLExporter` 用 `DOMSerializer.fromSchema` 产出外部 HTML → `cleanHTMLToMarkdown` 在同步上下文里跑完六步管线 → 返回 Markdown 字符串。

**【场景延伸】**
- 如果项目只有三四种块类型且永不扩展。答：自研序列化器的维护成本低于引入 unified 的依赖体积，但必须把「块模型变更需同步改两处」写进维护约定。
- 如果要导出的是纯文本而不是 Markdown。答：管线照样走，只把最后一步 `remarkStringify` 换成文本提取，前面针对标签结构的修补仍然必要。

**【追问】**
- 中间那层 HTML 能不能省掉，直接把块转成 HAST。答：技术上可以，但要自己实现块到 HAST 的映射，等于放弃 `toDOM` 已有的渲染定义，又退回两份事实。
- 复制功能和导出功能共用这条路径有什么风险。答：风险是单向的，复制对保真度更敏感，一旦为导出放宽结构，复制结果会跟着变。

**【易错】** 最容易答成「为了代码复用」就收尾。复用只是手段，真正的理由是 Markdown 的有损决策需要标签结构才能做，省掉中间层就没有决策的落点。

### 题目二：外部 HTML 为什么必须去掉 blockGroup 与 blockContainer

**【标准答案】**
> 这两层是编辑器为了块级选中、拖拽和手柄而引入的交互容器，对 HTML 读者没有意义，去掉之后嵌套信息一定丢，这是已知的投影损失。

① **三层结构的用途**：编辑器内部是 `blockGroup > blockContainer > blockContent` 三层。`blockGroup` 承担同级块的分组，`blockContainer` 承担单个块的选中与手柄锚点，`blockContent` 才是真实内容。前两层解决的是编辑交互问题，不是文档结构问题。

② **投影到通用 HTML 必然扁平**：`serializeBlocksExternalHTML` 只输出 `blockContent`，容器层不参与序列化。结果是非列表块的嵌套信息全部消失，因为嵌套原本靠 `blockGroup` 的层级表达，容器一去掉就没有东西承载层级了。源码注释里紧跟一句 `data is likely to be lost when converting back to original blocks`，这是给后续维护者的警告，不是待修的缺陷。

③ **列表是例外，要靠包装集合补回来**：`createExternalHTMLExporter` 调用时传了两个 `Set`，`orderedListTypes` 是 `new Set(['numberedListItem'])`，`unorderedListTypes` 是 `new Set(['bulletListItem', 'checkListItem'])`。序列化器据此判断哪些块要包进 `ol` 或 `ul`。列表嵌套因此得以保留，因为它有对应的 HTML 语法，而不依赖 `blockGroup`。

④ **列表里的非列表块必须提出来**：HTML 规定 `ul` 的子元素只能是 `li`，列表项下面挂一个代码块是非法的。所以序列化时要把这类块从列表里摘出来，在列表之后新建一个列表继续。这一点经常被误答成「简化输出」，实际是 HTML 语法强制的结构约束。

**【机制串联】**
`exportBlocks` 收到块数组 → `serializeBlocksExternalHTML` 递归遍历，遇到 `blockContent` 才输出 → 命中 `orderedListTypes` 或 `unorderedListTypes` 时包 `ol` 或 `ul` → 列表内的非列表块被提出重建列表 → 外层套一个 `div`，取 `innerHTML` 得到字符串。

**【场景延伸】**
- 如果导出目标是富文本而不是 Markdown。答：同样去掉容器层，因为 Word 与富文本编辑器都不认自定义容器，但需要在段落上补 `style` 保留对齐。
- 如果要求导出后还能无损转回块。答：必须额外输出块的父子关系，例如在 `blockContent` 上加 `data-parent-id`，并在转回时按 id 重建 `blockGroup`。

**【追问】**
- 为什么不用保留容器再给容器加 `class` 的方式。答：加了 `class` 也只是把编辑器私有结构泄漏给外部消费者，Markdown 转换器同样会把它当普通 `div`，反而多出一层无意义嵌套。
- `exportInlineContent` 为什么不走同一套列表逻辑。答：行内内容没有块级层级，只需要 `serializeInlineContentExternalHTML` 处理样式标签，不涉及 `ul` 包装。

**【易错】** 把容器层说成性能优化或者代码简化。它不是优化，是语义投影：编辑器模型有层级，通用 HTML 模型没有对应的层级载体，所以只能丢。

### 题目三：removeUnderlines 里两个分支的索引为什么要往相反方向调整

**【标准答案】**
> 就地改数组时索引必须跟着长度变化走：替换让数组变长所以要往后推，删除让数组变短所以要往前退一格。

① **缓存长度而不是每轮重读**：函数先把 `tree.children.length` 存进 `numChildElements`，循环条件用它而不是直接用 `tree.children.length`。循环体内会 `splice` 改数组，每轮重读长度要么提前结束，要么因为长度反复变化导致死循环。缓存之后由代码手动维护这个计数。

② **替换分支往后推**：`splice(i, 1, ...node.children)` 用一个 `u` 节点换掉 N 个孩子，数组净增 `N - 1`。所以先算 `numElementsAdded = node.children.length - 1`，再 `numChildElements += numElementsAdded`，最后 `i += numElementsAdded`。不推的话下一轮会处理刚插进来的第一个子节点，而这个子树已经被 `removeUnderlinesHelper(node)` 递归处理过一次，重复处理会浪费，更糟的是子节点里如果还有 `u`，会被重复展开。

③ **删除分支往前退**：空 `u` 节点走 `splice(i, 1)`，删掉后后面元素整体前移一位，`i` 不减就会跳过紧邻的下一个元素。所以同步做 `numChildElements--` 和 `i--`，让循环条件的上界也跟着收缩。

④ **递归顺序不能反**：`removeUnderlinesHelper(node)` 在判断 `tagName === 'u'` 之前调用，先处理子树再处理当前节点。如果反过来先摘掉 `u`，子节点已经被提到父层，递归就再也碰不到它们，嵌套的 `u` 会残留。

**【机制串联】**
`rehypeParse` 产出 HAST → 插件从根节点开始递归 → 遇到 element 先递归子树 → 回来判断 `tagName === 'u'` → 有孩子就展开并后移索引，没孩子就删除并前移索引 → 输出的树上不再有 `u`，文字原样保留。

**【场景延伸】**
- 如果改成先收集所有 `u` 节点再统一替换。答：索引问题消失，因为遍历和修改分离，但需要额外一轮遍历，且替换后父节点引用要在收集时就记好，否则展开位置会错。
- 如果只想去掉下划线样式而保留语义。答：不删标签，改成给 `u` 加一个 `class` 让 Markdown 输出原始 HTML，代价是纯 Markdown 环境里会显示成标签。

**【追问】**
- 为什么不能直接在 MDAST 阶段删节点。答：MDAST 里下划线已经退化成 `emphasis` 或纯文本，原始标签信息丢了，看不出哪段来自 `u`。
- 为什么不用 `unist-util-visit` 代替手写递归。答：可以，visit 内部已经处理了修改时的位置偏移，但项目为了少一个依赖选择了手写，代价就是这段索引维护。

**【易错】** 只说结论不说方向依据。面试官要听的是「替换变长所以加、删除变短所以减」这个推导，而不是背下 `i += numElementsAdded` 这个写法。

### 题目四：cleanHTMLToMarkdown 为什么不能写成 async

**【标准答案】**
> 它被 `dragstart` 事件同步调用，而 `dataTransfer` 在事件回调返回后就不能再写，所以整条转换链必须在一次同步执行内跑完。

① **调用点决定了函数形态**：拖拽手柄时要在 `dragstart` 里把选中块立刻转成 Markdown 写进 `dataTransfer`。浏览器的事件处理器返回后，`dataTransfer` 就关闭了。改成 async 函数，调用方拿到的是 Promise，写入时机必然晚于回调返回，写进去的内容会被丢弃。

② **unified 依赖是纯 ESM**：这条链依赖的 `unified`、`rehypeParse`、`rehypeRemark` 等包只提供 ESM 导出，在 CJS 环境里不能同步 `import`。所以不能靠「把 import 提到顶部」解决，必须让依赖先就位。

③ **用模块级变量换同步能力**：`esmDependencies.ts` 里导出一个 `let esmDependencies`，`initializeESMDependencies` 用 `Promise.all` 并行 `import` 十个包，装进这个变量。首次加载走异步，之后所有调用点直接读变量，`cleanHTMLToMarkdown` 因此可以写成同步的 `processSync`。

④ **代价是调用方必须提前 await**：忘了初始化就直接抛 `cleanHTMLToMarkdown requires ESM dependencies to be initialized`。`blocksToMarkdown` 是标准写法，第一行就 `await initializeESMDependencies()`。`SideMenuPlugin` 在构造函数里也调一次但不 await，目的是把首次拖拽的加载延迟藏进编辑器初始化阶段。

**【机制串联】**
`SideMenuPlugin` 构造时预热 `initializeESMDependencies` → 用户拖拽触发 `dragstart` → 同步调用 `cleanHTMLToMarkdown` → 读已就位的 `esmDependencies` 跑 `processSync` → 结果写入 `dataTransfer`。

**【场景延伸】**
- 如果导出场景不需要同步。答：直接把 `cleanHTMLToMarkdown` 改成 async 并用 `await import()`，去掉模块级可变状态，测试之间也不会互相影响。
- 如果允许模块级可变状态但要求可测试。答：把 `esmDependencies` 改成可注入的参数，`initializeESMDependencies` 返回实例，调用方持有并传入。

**【追问】**
- 改成 async 之后再让调用方 await 能不能解决。答：解决不了，事件处理器不给 await 的机会，回调必须同步返回，Promise 链在回调之后才结算。
- 模块级变量带来什么已知副作用。答：同进程内只初始化一次，测试之间 `esmDependencies` 不会重置，多实例测试会读到上一轮的状态。

**【易错】** 把原因答成性能更好或者代码更简单。真正的原因是同步上下文里 `dataTransfer` 有写入窗口限制，这是个硬约束，不是偏好。

## 验证与边界

可执行的验证路径：

- **两段一致性**：对同一份文档，`exportBlocks` 的 HTML 与 `blocksToMarkdown` 内部的中间 HTML 应完全一致（在 `cleanHTMLToMarkdown` 前打日志对比）。
- **下划线清除**：源文档含 `<u>` 时，输出 Markdown 中不应出现 `<u>` 标签，文字应保留。
- **checkbox 空格**：任务列表块导出后应为 `- [ ] 文字` 或 `- [x] 文字`，`]` 与文字之间有一个空格。
- **列表边界**：列表项下挂代码块，导出后代码块应在列表之外（围栏不与 `-` 同级嵌套）。
- **同步可用**：在 `dragstart` 里调 `cleanHTMLToMarkdown`，不抛 `requires ESM dependencies` 错误即通过。
- **有损清单**：导出含颜色的块，检查输出里没有颜色信息（这是预期，不是 bug）。

边界与失效条件：

- 本篇的管线顺序基于当前实现，若把 `remark-gfm` 移到 `rehype-remark` 之前，表格与任务列表的转换会失效。
- `handlers.text` 覆盖默认转义后，文本里的 `*`、`_`、`[` 不会被转义，再解析时可能被误认成语法；单元格含裸 `|` 的表格行会被多切出一列，这一项在上面的保真度表里标为条件保留。
- `esmDependencies` 是模块级变量，同进程内只初始化一次，测试之间不会重置。
- 表格合并单元格在 GFM 里没有语法，导出一定丢，这与实现无关。
- `removeUnderlines` 只处理 `<u>`，其他 Markdown 不支持的标签（`<mark>`、`<sub>`）不会被清理，可能以原始 HTML 形式出现在输出里。

## 参考文档

### 标准 API

| API | 用途 | 官方文档 |
|---|---|---|
| `DOMParser`（ProseMirror） | 序列化与反序列化节点 | [ProseMirror · model](https://prosemirror.net/docs/ref/#model.DOMSerializer) |
| `Element.innerHTML` | 取片段 HTML 字符串 | [MDN · innerHTML](https://developer.mozilla.org/zh-CN/docs/Web/API/Element/innerHTML) |
| 动态 `import()` | 异步加载 ESM 依赖 | [MDN · import()](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/import) |
| `Promise.all` | 并行加载十个包 | [MDN · Promise.all](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Promise/all) |

### 第三方库

| 库 | 用途 | 官方文档 |
|---|---|---|
| `unified` | 插件式语法树处理管线 | [unified · Docs](https://github.com/unifiedjs/unified) |
| `rehype-parse` | HTML 到 HAST | [rehype-parse](https://github.com/rehypejs/rehype/tree/main/packages/rehype-parse) |
| `rehype-remark` | HAST 到 MDAST | [rehype-remark](https://github.com/rehypejs/rehype-remark) |
| `remark-gfm` | GFM 扩展（表格、任务列表） | [remark-gfm](https://github.com/remarkjs/remark-gfm) |
| `remark-stringify` | MDAST 转 Markdown 文本 | [remark-stringify](https://github.com/remarkjs/remark-stringify) |
| `hast` | HAST 节点类型 | [hast](https://github.com/syntax-tree/hast) |

### 验证工具链

| 工具 | 用途 | 官方文档 |
|---|---|---|
| AST Explorer | 在线查看 HAST 与 MDAST 结构 | [AST Explorer](https://astexplorer.net/) |
| Markdown 预览 | 校验输出语法 | [Markdown Live Preview](https://markdownlivepreview.com/) |

## 总结

这一层的设计可以概括成一句话：把有损转换拆成两段，把有损点显式化。

- **两段**：块先过 `toExternalHTML` 变成 HTML，再由 unified 变成 Markdown，中间 HTML 是唯一事实。
- **四处差异**：去容器、列表包 `ul/ol`、列表内非列表块外提、外套 `div`，每条都对应一项信息损失。
- **两个插件**：`removeUnderlines` 解决 Markdown 无下划线，`addSpacesToCheckboxes` 解决 remark 不补空格。
- **索引修正**：替换时 `i += N-1`，删除时 `i--`，两个方向相反，且长度必须手动维护。
- **同步约束**：拖拽事件里必须同步完成，代价是 ESM 依赖要提前异步加载并存在模块变量里。
- **有损清单**：十项信息六项会丢，判断标准是目标格式有没有对应语法，而不是源文档有没有这个信息。

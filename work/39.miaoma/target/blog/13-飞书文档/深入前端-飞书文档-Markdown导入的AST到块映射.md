# 深入前端: 飞书文档-Markdown 导入的 AST 到块映射

## 纲要

- **反向管线**：Markdown 先变 HTML 再变块，与导出方向完全对称
- **自定义 code handler**：为什么语言必须写成 `data-language` 而不是 `class="language-x"`
- **顶层节点选 blockGroup**：为什么不能直接 parse 成 `doc`
- **逐个转块**：`nodeToBlock` 的循环与它不做的事
- **嵌套列表提升**：`li > ul` 提到 `li` 之后，以及空 `li` 的清理
- **三种节点的处理顺序**：文档顺序、父子顺序、兄弟顺序哪一个先
- **往返有损**：导入后再导出，哪些东西回不来
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

导入是导出的逆运算，但不是逆函数。导出把块压成 HTML，导入把 HTML 还原成块，中间那层 HTML 丢过一次信息，导入只能还原「HTML 里还有的部分」。

这一层的实现选择与导出对称：Markdown 不直接解析成块，先转 HTML，再用 ProseMirror 的 `DOMParser` 解析。理由是 `DOMParser` 会走 schema 里每个节点定义的 `parseDOM` 规则，那是唯一一份「HTML 标签到节点类型」的映射。自己写一份 Markdown 到块的映射，就等于又造了一份事实。

本篇拆这条反向管线，重点在两处：`code` 节点的自定义 handler，和嵌套列表的结构提升。

代码摘录会省掉类型名与文件名的命名空间前缀（统一写成 `DocEditor`），逻辑与仓库一致。

范围先说清楚：本篇只讲编辑器内部的 Markdown→块管线，也就是「HTML 中转 + schema 解析 + 四种基础块 + 列表提升」这一段。飞书开放平台的块类型对照（`paragraph`、`heading`、`code`、`list`、`quote`、`table`、`image` 这些类型与 API 里的 `block_type` 枚举怎么对应）、代码块的语言枚举、表格转换限制、图片上传流程、`elements` 富文本结构，都不在这条管线的射程内，要覆盖得对照官方文档另起一篇。

## 反向管线

```typescript
// packages/core/src/api/parsers/markdown/parseMarkdown.ts
export async function markdownToBlocks<BSchema extends BlockSchema, I extends InlineContentSchema, S extends StyleSchema>(
    markdown: string,
    blockSchema: BSchema,
    icSchema: I,
    styleSchema: S,
    pmSchema: Schema
): Promise<Block<BSchema, I, S>[]> {
    const deps = await initializeESMDependencies()
    const htmlString = deps.unified
        .unified()
        .use(deps.remarkParse.default)
        .use(deps.remarkGfm.default)
        .use(deps.remarkRehype.default, {
            handlers: {
                ...(deps.remarkRehype.defaultHandlers as any),
                code,
            },
        })
        .use(deps.rehypeStringify.default)
        .processSync(markdown)

    return HTMLToBlocks(htmlString.value as string, blockSchema, icSchema, styleSchema, pmSchema)
}
```

五步，与导出的六步几乎镜像：

| 步骤 | 导出方向 | 导入方向 |
|---|---|---|
| 1 | `rehypeParse` HTML 到 HAST | `remarkParse` Markdown 到 MDAST |
| 2 | `removeUnderlines` 修 HAST | `remarkGfm` 加 GFM 支持 |
| 3 | `addSpacesToCheckboxes` 修 HAST | `remarkRehype` MDAST 到 HAST |
| 4 | `rehypeRemark` HAST 到 MDAST | `rehypeStringify` HAST 到 HTML |
| 5 | `remarkGfm` 加 GFM | 无 |
| 6 | `remarkStringify` MDAST 到文本 | 无 |

导入少了两个「修补」步骤，多了一步「HTML 字符串化」。少修补是因为 Markdown 语法比 HTML 严格，能通过解析的 Markdown 结构基本是干净的；多一步字符串化是因为下游 `HTMLToBlocks` 吃的是字符串而不是 HAST。

`handlers` 那一行是整个管线的关键：

```typescript
.use(deps.remarkRehype.default, {
    handlers: {
        ...(deps.remarkRehype.defaultHandlers as any),
        code,
    },
})
```

它把默认 handler 表整体展开，只覆盖 `code` 一项。展开是必须的，因为 `handlers` 是替换而不是合并，只传 `{ code }` 会让其他所有节点类型失去默认处理。

`as any` 的出现说明 `defaultHandlers` 的类型与实际用法不匹配（类型上可能是函数或对象，实际这里当对象用）。这是一个类型断言的实用场景，也是一个隐患：上游改了 `defaultHandlers` 的形状，这里会静默出错。

```mermaid
graph LR
    A["Markdown 文本"] -->|"remarkParse"| B["MDAST"]
    B -->|"remarkGfm"| B2["MDAST + 表格/任务列表"]
    B2 -->|"remarkRehype<br/>自定义 code"| C["HAST"]
    C -->|"rehypeStringify"| D["HTML 字符串"]
    D -->|"liftNestedLists"| E["规范化 HTML"]
    E -->|"DOMParser.fromSchema"| F["ProseMirror 节点树"]
    F -->|"nodeToBlock 循环"| G["块数组"]
```

## 自定义 code handler

默认的 `mdast-util-to-hast` 在处理代码块时，输出是这样的：

```html
<pre><code class="language-typescript">const a = 1</code></pre>
```

语言写成 `class="language-typescript"`。这是 GitHub 的约定，不是标准。而这个项目的 schema 里，代码块的 `parseDOM` 规则读的是另一个属性：

```typescript
function code(state: any, node: any) {
    const value = node.value ? node.value : ''
    const properties: any = {}

    if (node.lang) {
        properties['data-language'] = node.lang
    }

    let result: any = {
        type: 'element',
        tagName: 'code',
        properties,
        children: [{ type: 'text', value }],
    }

    if (node.meta) {
        result.data = { meta: node.meta }
    }

    state.patch(node, result)
    result = state.applyData(node, result)

    result = {
        type: 'element',
        tagName: 'pre',
        properties: {},
        children: [result],
    }
    state.patch(node, result)
    return result
}
```

两个差别：`data-language` 代替 `class`，以及 `node.meta` 被挂到 `result.data.meta`。

`data-language` 的选择是「不依赖样式类名」。`class="language-x"` 的语义是「给这个元素加一个样式类」，而语言标识不是样式，是数据。用 `data-*` 属性表达数据，用 `class` 表达样式，这是 HTML 的基本分工。样式类名可能被主题系统改写（比如加前缀、加哈希），`data-*` 不会。

`node.meta` 是 Markdown 代码围栏起始行上、语言名之后的那段元信息。比如起始行写成语言名加 `title="a.js"` 的形式，`node.meta` 拿到的就是 `title="a.js"` 这段文字。默认 handler 会丢掉它，自定义 handler 把它挂在 `data` 上，下游可以取。

注意 `state.patch` 与 `state.applyData` 的调用次数并不对称：`patch` 在内外两层各调一次（先 `code`，包成 `pre` 之后再对 `pre` 调一次），`applyData` 只对内层 `code` 调一次。这两个方法来自 `mdast-util-to-hast` 的 `State` 对象：`patch` 把源节点的位置信息（行号列号）复制到目标节点，`applyData` 处理 `node.data.hName`、`node.data.hProperties` 这类覆盖。所以源节点的 `data` 只能改写 `<code>` 这一层的标签与属性，`<pre>` 拿到的只有位置信息，`hProperties` 覆盖不到它。

`state.patch` 的实际价值是错误定位。解析出错时能报出「第几行第几列的代码块有问题」，没有位置信息只能报「某个代码块」。

## 顶层节点选 blockGroup

```typescript
// packages/core/src/api/parsers/html/parseHTML.ts
export async function HTMLToBlocks<BSchema extends BlockSchema, I extends InlineContentSchema, S extends StyleSchema>(
    html: string,
    blockSchema: BSchema,
    icSchema: I,
    styleSchema: S,
    pmSchema: Schema
): Promise<Block<BSchema, I, S>[]> {
    const htmlNode = nestedListsToDocStructure(html)
    const parser = DOMParser.fromSchema(pmSchema)

    const parentNode = parser.parse(htmlNode, {
        topNode: pmSchema.nodes['blockGroup'].create(),
    })

    const blocks: Block<BSchema, I, S>[] = []

    for (let i = 0; i < parentNode.childCount; i++) {
        blocks.push(nodeToBlock(parentNode.child(i), blockSchema, icSchema, styleSchema))
    }

    return blocks
}
```

`topNode` 指定 `blockGroup` 而不是默认的 `doc`，这是这一层最容易看漏的决定。

ProseMirror 的 `DOMParser.parse(dom, options)` 默认顶层是 `doc`，而 `doc` 的内容表达式通常是 `blockGroup+`。直接 parse 成 `doc` 也能跑，为什么不用？

因为这一层的输入是「一篇文章的 HTML 片段」，它可能只有一段文字，也可能是一堆列表。如果顶层是 `doc`，`doc` 的内容规则（`blockGroup+`）会要求至少有一个 `blockGroup`，`DOMParser` 于是会自动补一层包装，也可能因为补不进去而丢内容。指定 `topNode` 为 `blockGroup`，等于告诉解析器「你拿到的就是块组的子内容，别自己补包装」。

```typescript
const parentNode = parser.parse(htmlNode, {
    topNode: pmSchema.nodes['blockGroup'].create(),
})
```

`pmSchema.nodes['blockGroup'].create()` 创建一个空的块组节点，`parse` 会把解析出的子节点塞进它。注意这里调 `create()` 不带内容，因为内容是在 parse 过程中填的。

还有一处注释掉的备选方案：

```typescript
// Other approach might be to use
// const doc = pmSchema.nodes["doc"].createAndFill()!;
// and context: doc.resolve(3),
```

`createAndFill` 会自动补齐必需子节点，`context` 参数用于告诉解析器「你所在的位置上下文是什么」（影响某些依赖父节点的解析规则，比如列表项需要知道自己在不在列表里）。这条路也能走通，但要自己构造一个合法的空文档再 `resolve(3)`，代码更绕。选 `topNode` 是更轻的做法。

循环那部分：

```typescript
for (let i = 0; i < parentNode.childCount; i++) {
    blocks.push(nodeToBlock(parentNode.child(i), blockSchema, icSchema, styleSchema))
}
```

`nodeToBlock` 把节点转成块对象，参数里没有 `editor`，也没有 `blockCache`（对比导出侧的 `nodeToBlock(..., editor.blockCache)`）。这说明导入路径不需要缓存，因为块是新建的，没有「同一个块第二次转」的情况。

`child(i)` 拿的是直接子节点。因为 `topNode` 是 `blockGroup`，直接子节点就是一个个 `blockContainer`，正好对应一个个块。如果 `topNode` 选了 `doc`，直接子节点会是 `blockGroup`，就要多一层循环，而且可能出现「一个块组里套多个块组」的异常结构。

## 嵌套列表提升

`nestedListsToDocStructure` 是导入侧最重要的一步规范化。它的注释直接画了前后对比：

```
Step 1, Turns:
<ul>
 <li>item</li>
 <li>
  <ul>
     <li>...</li>
     <li>...</li>
  </ul>
 </li>
Into:
<ul>
 <li>item</li>
 <ul>
     <li>...</li>
     <li>...</li>
 </ul>
</ul>
```

实现：

```typescript
function liftNestedListsToParent(element: HTMLElement) {
    element.querySelectorAll('li > ul, li > ol').forEach(list => {
        const index = getChildIndex(list)
        const parentListItem = list.parentElement!
        const siblingsAfter = Array.from(parentListItem.childNodes).slice(index + 1)
        list.remove()
        siblingsAfter.forEach(sibling => {
            sibling.remove()
        })

        parentListItem.insertAdjacentElement('afterend', list)

        siblingsAfter.reverse().forEach(sibling => {
            if (isWhitespaceNode(sibling)) {
                return
            }
            const siblingContainer = document.createElement('li')
            siblingContainer.append(sibling)
            list.insertAdjacentElement('afterend', siblingContainer)
        })
        if (parentListItem.childNodes.length === 0) {
            parentListItem.remove()
        }
    })
}
```

逐步拆：

**`querySelectorAll('li > ul, li > ol')` 一次选全。** 选的是「直接父级是 `li` 的列表」，这正是需要提升的那一类。嵌套三层的列表会在同一个集合里命中两次（第二层的 `ul` 和第三层的 `ul`），`forEach` 按文档顺序处理：外层先提升，内层那个 `li > ul` 此时还原样挂在被提升的 `ul` 里，循环走到它时再提升一次。所以不需要「再调用一轮」，一次遍历就能把两级都提上去，前提正是 `querySelectorAll` 返回静态 NodeList——条目在调用时就固定，中途的 DOM 变化不会改变这次要遍历的集合。

**`siblingsAfter` 先记下来。** 列表后面的兄弟节点（通常是一段接着写的文字）在 HTML 语义里属于「这个列表项的第二段内容」，但提升之后它们会失去归属。所以先把它们摘出来，等列表挪好再重新包成 `<li>` 插回去。

**`list.remove()` 与兄弟节点摘除的顺序。** 先摘列表再摘兄弟，这样 `siblingsAfter` 引用还在，摘除时不会因为结构变化拿错。

**`insertAdjacentElement('afterend', list)`** 把列表插到原 `<li>` 之后，成为 `<ul>` 的直接子级。这一步之后，结构从「`ul > li > ul`」变成「`ul > li + ul`」，也就是注释里画的样子。

**兄弟节点反向插入。**

```typescript
siblingsAfter.reverse().forEach(sibling => {
    if (isWhitespaceNode(sibling)) {
        return
    }
    const siblingContainer = document.createElement('li')
    siblingContainer.append(sibling)
    list.insertAdjacentElement('afterend', siblingContainer)
})
```

每个兄弟节点包一个 `<li>`，插在列表之后。反向遍历是因为 `insertAdjacentElement('afterend')` 每次都插在列表紧后面，正序插入会让顺序颠倒（第一个插进去的被后一个挤到后面）。反转后逐个插入，最终顺序与原始顺序一致。

这是一处典型的「锚点固定、循环正序导致逆序」的问题。用 `insertBefore` 配合 `nextSibling` 也能正序做，但代码更绕。

**空 `<li>` 清理。** 原来那个 `<li>` 里的列表被移走、兄弟节点被摘走之后，可能只剩空白文本节点。`childNodes.length === 0` 判断的是「一个子节点都没有」，所以如果只剩空白，这个 `<li>` 不会被删，会留下一个空的列表项。严格说这里应该用「所有子节点都是空白」来判断，源码用的是长度，这是一个边界遗漏：`<li>\n  <ul>...</ul>\n</li>` 提升后，`li` 里只剩列表前面那一个换行文本节点——列表后面的空白节点已经跟着 `siblingsAfter` 被摘走了——`childNodes.length` 为 1，不会被删。

实际影响有限，因为空 `<li>` 在块模型里会变成一个空段落块，视觉上多一个空行。用户能删掉，所以没被当成 bug 修。

```mermaid
graph TD
    subgraph 提升前
        A1["ul"] --> A2["li: item"]
        A1 --> A3["li"]
        A3 --> A4["ul: 子项1, 子项2"]
        A3 --> A5["文本: 后续段落"]
    end
    subgraph 提升后
        B1["ul"] --> B2["li: item"]
        B1 --> B3["ul: 子项1, 子项2"]
        B1 --> B4["li: 后续段落"]
    end
    A1 -.->|"提升 + 重新包 li"| B1
```

## 三种顺序

这一层涉及三种顺序，混淆会写出看似正确实则错乱的代码：

**文档顺序**：`querySelectorAll` 返回的顺序。外层列表先于内层，因为 DOM 树是先序遍历。

**父子顺序**：提升一个列表时，必须先把它从父 `li` 里摘出来，再插到父 `li` 之后。顺序反了会变成「先插入一份、再删除原来的」，DOM 里短暂出现两份，`querySelectorAll` 的静态集合不受影响，但 `parentListItem.childNodes` 会变。

**兄弟顺序**：被摘出的兄弟节点要反向插入，否则最终顺序颠倒。

三种顺序叠在一起，就是这个函数看起来只有二十行、实际很容易写错的原因。判断写对没写对的标准只有一个：拿一份三层嵌套、每层都带后续文字的 Markdown，导入后检查层级与文字归属。

## 往返有损

导入后再导出，能回来的是结构，回不来的是样式：

| 信息 | 导入 | 再导出 | 说明 |
|---|---|---|---|
| 标题层级 | 保留 | 保留 | `#` 数量对应 |
| 列表嵌套 | 保留 | 保留 | 提升后再包回 `ul` |
| 代码块语言 | 保留 | 保留 | 靠 `data-language` 传递 |
| 任务列表勾选 | 保留 | 保留 | GFM `[x]` |
| 表格 | 保留 | 保留 | GFM 表格 |
| 表格合并单元格 | 丢 | 丢 | GFM 无此语法 |
| 文字颜色 | 丢 | 丢 | Markdown 无语法 |
| 块 id | 新建 | 丢 | 导入时由 UniqueID 生成 |
| 块嵌套（非列表） | 拍平 | 拍平 | Markdown 无对应表达 |

这张表说明一件事：**Markdown 是一个表达力很窄的格式**。把它当交换格式，就等于接受这些损失。想无损，必须用项目自己的 JSON 格式。

## API 速览

### markdownToBlocks

- 所属模块：`packages/core/src/api/parsers/markdown/parseMarkdown.ts`
- 签名：`markdownToBlocks(markdown, blockSchema, icSchema, styleSchema, pmSchema): Promise<Block[]>`
- 语义：Markdown 经五段管线转 HTML，再交给 `HTMLToBlocks`

```typescript
const blocks = await markdownToBlocks(md, editor.schema.blockSchema, editor.schema.inlineContentSchema, editor.schema.styleSchema, editor.pmSchema)
```

### HTMLToBlocks

- 所属模块：`packages/core/src/api/parsers/html/parseHTML.ts`
- 签名：`HTMLToBlocks(html, blockSchema, icSchema, styleSchema, pmSchema): Promise<Block[]>`
- 语义：先规范化嵌套列表，再用 `DOMParser` 解析，最后逐个转块

```typescript
const blocks = await HTMLToBlocks('<h1>标题</h1>', bSchema, iSchema, sSchema, pmSchema)
```

### nestedListsToDocStructure

- 所属模块：`packages/core/src/api/parsers/html/util/nestedLists.ts`
- 签名：`(html: string) => HTMLElement`
- 语义：把 `li > ul` 提升为 `li` 的兄弟，空 `li` 清理（仅当完全无子节点）

```typescript
const normalized = nestedListsToDocStructure(rawHTML)
```

### DOMParser.parse

- 所属库：`prosemirror-model`
- 签名：`parse(dom: Node, options?: { topNode?: Node; context?: ResolvedPos; preserveWhitespace?: boolean }): Node`
- 语义：按 schema 的 `parseDOM` 规则把 DOM 转成节点树

```typescript
const node = DOMParser.fromSchema(schema).parse(dom, { topNode: schema.nodes.blockGroup.create() })
```

### remarkRehype 的 handlers

- 所属库：`remark-rehype`
- 用法：`handlers: { ...defaultHandlers, code: myHandler }`
- 注意：`handlers` 是替换不是合并，必须展开默认表

```typescript
.use(remarkRehype, { handlers: { ...defaultHandlers, code } })
```

### nodeToBlock

- 所属模块：`packages/core/src/api/nodeConversions/nodeToBlock.ts`
- 签名：`nodeToBlock(node, blockSchema, icSchema, styleSchema, blockCache?): Block`
- 语义：把 ProseMirror 节点转成块对象；导入路径不传缓存

```typescript
const block = nodeToBlock(containerNode, bSchema, iSchema, sSchema)
```

## Demo 简单示例

这个示例复刻嵌套列表提升，以及「语言标识写在哪个属性上」的差别。它是纯 DOM 操作，可以直接在浏览器里跑。

### 运行说明

保存为 `markdown-import-demo.html`，浏览器打开。左侧是原始 HTML（模拟 Markdown 转出来的结构），右侧是提升后的结构与最终块列表。点「提升」观察 `li > ul` 如何变成 `li + ul`。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>嵌套列表提升与块映射</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; }
    .wrap { display: flex; gap: 16px; }
    .pane { flex: 1; }
    textarea { width: 100%; height: 240px; font-family: ui-monospace, monospace; font-size: 13px; }
    pre { background: #fafafa; border: 1px solid #e3e3e3; padding: 10px; height: 240px; overflow: auto; font-size: 13px; white-space: pre-wrap; }
    button { padding: 6px 12px; margin-bottom: 8px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="pane">
      <button id="run">提升并解析</button>
      <textarea id="src"><ul>
  <li>第一项</li>
  <li>第二项
    <ul>
      <li>子项 A</li>
      <li>子项 B</li>
    </ul>
    第二项的后续段落
  </li>
  <li>第三项</li>
</ul>
<pre><code data-language="ts">const a = 1</code></pre></textarea>
    </div>
    <div class="pane">
      <pre id="out"></pre>
    </div>
  </div>

  <script>
    function getChildIndex(node) {
      return Array.prototype.indexOf.call(node.parentElement.childNodes, node)
    }

    function isWhitespaceNode(node) {
      return node.nodeType === 3 && !/\S/.test(node.nodeValue || '')
    }

    function liftNestedListsToParent(element) {
      element.querySelectorAll('li > ul, li > ol').forEach(list => {
        const index = getChildIndex(list)
        const parentListItem = list.parentElement
        const siblingsAfter = Array.from(parentListItem.childNodes).slice(index + 1)
        list.remove()
        siblingsAfter.forEach(s => s.remove())

        parentListItem.insertAdjacentElement('afterend', list)

        siblingsAfter.reverse().forEach(sibling => {
          if (isWhitespaceNode(sibling)) return
          const li = document.createElement('li')
          li.append(sibling)
          list.insertAdjacentElement('afterend', li)
        })

        if (parentListItem.childNodes.length === 0) {
          parentListItem.remove()
        }
      })
      return element
    }

    // 把规范化后的 DOM 转成块数组，只认四种类型
    function toBlocks(root) {
      const blocks = []

      const walkList = (ul, depth) => {
        for (const li of ul.children) {
          if (li.tagName !== 'LI') continue
          const nested = li.querySelector(':scope > ul, :scope > ol')
          const text = [...li.childNodes]
            .filter(n => n.nodeType === 3 || (n.nodeType === 1 && n.tagName !== 'UL' && n.tagName !== 'OL'))
            .map(n => n.textContent.trim())
            .filter(Boolean)
            .join(' ')
          if (text) blocks.push({ type: 'bulletListItem', content: text, indent: depth })
          if (nested) walkList(nested, depth + 1)
        }
      }

      for (const node of root.children) {
        const tag = node.tagName
        if (tag === 'UL' || tag === 'OL') {
          walkList(node, 0)
        } else if (tag === 'PRE') {
          const code = node.querySelector('code')
          blocks.push({
            type: 'codeBlock',
            language: code ? code.getAttribute('data-language') || '' : '',
            content: (code || node).textContent,
          })
        } else if (tag === 'P') {
          blocks.push({ type: 'paragraph', content: node.textContent.trim() })
        } else if (/^H[1-6]$/.test(tag)) {
          blocks.push({ type: 'heading', level: Number(tag[1]), content: node.textContent.trim() })
        }
      }

      return blocks
    }

    function run() {
      const raw = document.getElementById('src').value
      const dom = new DOMParser().parseFromString(raw, 'text/html')
      const root = dom.body
      const before = root.innerHTML

      liftNestedListsToParent(root)
      const after = root.innerHTML
      const blocks = toBlocks(root)

      document.getElementById('out').textContent =
        '=== 提升前 ===\n' + before.trim() +
        '\n\n=== 提升后 ===\n' + after.trim() +
        '\n\n=== 块数组 ===\n' + JSON.stringify(blocks, null, 2)
    }

    document.getElementById('run').onclick = run
    run()
  </script>
</body>
</html>
```

### 代码说明

`liftNestedListsToParent` 与源码逐行对应，唯一差别是这里同步返回 `element`，源码不返回。

`walkList` 用 `:scope > ul` 只取直接子级列表，避免把更深层的列表重复算进来。`text` 的过滤把直接子 `ul/ol` 排除掉，只留文字与行内元素，否则父项的文字里会混进子项内容。

块数组里 `indent` 字段是用深度算的，真实块模型里嵌套靠块的父子关系表达，不是一个数字。这里用数字是为了让输出可读。

`codeBlock` 读的是 `data-language`，改成读 `class` 就取不到语言，这正好演示了自定义 handler 的必要性。

### 技术点总结

- 规范化在解析之前，解析器只负责「认识的结构」。
- 提升列表时兄弟节点要反向插回，否则顺序颠倒。
- 语言标识放 `data-*` 而不是 class，避免与样式系统耦合。

## 项目难点与解决方案

### 核心难点

- **两份事实**：标签到节点的映射只能有一份，必须在 schema 的 `parseDOM` 里。
- **语言丢失**：默认 handler 输出 `class="language-x"`，与 schema 期望的属性不一致。
- **顶层节点**：parse 成 `doc` 会触发自动补齐，可能丢内容。
- **结构提升**：`li > ul` 必须变成 `li + ul`，否则解析器拍平或丢弃。
- **兄弟归属**：提升后原列表项的后续文字要重新包 `<li>`，反向插入保序。
- **空节点残留**：只剩空白文本的 `<li>` 不会被清理，留下空块。

### 解决方案

- 复用 `DOMParser.fromSchema` 与 schema 的 `parseDOM`，不自己写映射表。
- 自定义 `code` handler 输出 `data-language`，并保留 `node.meta`。
- `topNode` 指定 `blockGroup`，跳过 `doc` 的自动补齐。
- 解析前跑 `nestedListsToDocStructure` 做结构规范化。
- 兄弟节点 `reverse()` 后用 `insertAdjacentElement('afterend')` 逐个插回。
- 空 `li` 判断用 `childNodes.length`，已知对纯空白节点无效，靠用户手动清理。

### 广度

覆盖 Markdown 解析、语法树转换、HTML 规范化、DOM 到节点映射、节点到块五个环节，向上支撑导入与粘贴，向下依赖 schema 的解析规则。

### 深度

细节集中在几处：为什么 `handlers` 必须展开默认表、`data-language` 与 `class` 的取舍、`topNode` 选 `blockGroup` 的后果、提升时三种顺序的交织、`querySelectorAll` 静态集合的作用、空 `li` 判断的边界遗漏。

### 复杂度

- **管道复杂度**：五段转换，每段有自己的语法树与约定。
- **结构复杂度**：列表在 HTML 与块模型之间不同构，必须显式提升。
- **顺序复杂度**：文档序、父子序、兄弟序三种叠加，写错不报错只错乱。

## 面试考点精讲

### 题目1：Markdown 导入为什么也走 HTML 中转

**【标准答案】**
> 因为标签到节点类型的映射只允许有一份，它写在 schema 每个节点的 `parseDOM` 规则里。自己再写一套 Markdown 到块的映射，等于给同一件事造了第二份事实。

① **映射的唯一来源**：`DOMParser.fromSchema(pmSchema)` 解析时会逐个节点匹配 `parseDOM` 规则。HTML 导入走这套规则，Markdown 导入如果绕过它，两条路径对同一个语义的判断就可能不一致，而这种不一致不会报错，只会让同一种内容在两条入口里长得不一样。

② **管线的五步**：`remarkParse` 把 Markdown 转成 MDAST，`remarkGfm` 补表格与任务列表，`remarkRehype` 转成 HAST 并注入自定义 `code` handler，`rehypeStringify` 转成 HTML 字符串，最后交给 `HTMLToBlocks` 走 `DOMParser`。

③ **与导出方向对称**：导出是 HTML 到 HAST 到 MDAST 到文本，导入是镜像的逆序。少了两步 HAST 修补，因为 Markdown 语法比 HTML 严格，能通过解析的结构基本是干净的；多了一步字符串化，因为下游 `HTMLToBlocks` 吃的是字符串而不是 HAST。

④ **代价**：多两次语法树转换，性能不如直接从 Markdown 解构。之所以接受这个代价，是因为解析规则的重复维护成本远高于几十毫秒的转换开销，而规则漂移引发的问题极难定位。

**【机制串联】**
Markdown 文本 → `remarkParse` 得到 MDAST → `remarkGfm` 扩展 → `remarkRehype` 得到 HAST → `rehypeStringify` 得到 HTML 字符串 → `nestedListsToDocStructure` 规范化 → `DOMParser.parse` 按 schema 生成节点树 → `nodeToBlock` 循环转成块数组。

**【场景延伸】**
- 只想支持一小部分 Markdown 语法。答：仍然建议走 HTML 中转，用 schema 裁剪支持的节点类型，而不是另写一套解析，否则两条入口的语义迟早分叉。
- 导入大文件时性能吃紧。答：瓶颈在 ESM 依赖初始化与两次语法树转换，可以缓存 `initializeESMDependencies` 的结果，不要动映射这一层。

**【追问】**
- 为什么不直接解析成块。答：块是编辑器内部模型，它由 ProseMirror 节点转换而来，跳过节点层就绕过了 schema 的校验与规范化。
- `unified` 管线里哪一步最容易出问题。答：`handlers` 的覆盖方式，它是替换不是合并，必须展开默认表。

**【易错】** 以为走 HTML 中转是历史包袱。它是「映射只有一份」这条约束的直接结果，删掉就等于允许两套规则并存。

### 题目2：自定义 code handler 为什么把语言写到 data-language

**【标准答案】**
> 因为语言标识是数据，不是样式。默认 handler 输出 `class="language-typescript"`，那是 GitHub 的约定而非标准，而 schema 的 `parseDOM` 读的是 `data-language`，两边对不上语言就丢了。

① **默认输出的问题**：`mdast-util-to-hast` 处理代码块时输出 `pre` 套 `code`，语言挂在 `class` 上。`class` 的语义是给元素加样式类，用它承载语言，等于把数据和样式混在一个属性里。

② **样式类名会被改写**：主题系统可能给类名加前缀、加哈希，构建工具可能做类名压缩。这些处理都是为了样式，却会连带把语言标识一起破坏。`data-*` 属性不参与样式系统，不会被任何一层改写。

③ **自定义 handler 做了什么**：`code(state, node)` 里用 `properties['data-language'] = node.lang` 写入语言，把 `node.meta` 挂到 `result.data.meta`，然后不对称地调这两个方法——`state.patch` 在内外两层各一次，`state.applyData` 只对内层 `code` 一次。`patch` 复制源节点的位置信息，`applyData` 处理 `hName`、`hProperties` 这类覆盖，所以 `data` 的覆盖只落到 `code` 上，`pre` 只被补了位置。

④ **`handlers` 必须展开默认表**：`handlers: { ...defaultHandlers, code }`。`handlers` 是替换不是合并，只传 `{ code }` 会让其余节点类型全部失去默认处理，整篇文档只剩代码块能解析。那句 `as any` 是因为 `defaultHandlers` 的类型声明与实际用法不匹配，也是隐患，上游改了形状这里会静默出错。

**【机制串联】**
MDAST 的 `code` 节点到达 → 自定义 handler 读 `node.lang` 与 `node.meta` → 写进 `properties['data-language']` 与 `data.meta` → `patch` 补位置 → `applyData` 应用覆盖 → 包一层 `pre` → 字符串化后 schema 的 `parseDOM` 按 `[data-language]` 取到语言。

**【场景延伸】**
- 要兼容外部给的 `class="language-x"`。答：`parseDOM` 加一条备选选择器，先读 `data-language` 再回退到 class，顺序不能反，否则自定义 handler 的输出会被 class 覆盖。
- 代码围栏带标题信息。答：`node.meta` 拿到的就是语言名之后那段文字，挂到 `data.meta` 上，下游可以当标题用。

**【追问】**
- 为什么 `state.patch` 有价值。答：它把行号列号复制过去，解析出错时能报出第几行第几列，没有位置信息只能报某个代码块。
- 行内代码也走这个 handler 吗。答：不走，只处理 `code` 节点，`inlineCode` 仍走默认，Markdown 本身也没有给它表达语言的语法。

**【易错】** 以为把 class 名对齐就能解决。真正的差异是数据与样式的职责划分，class 在生产环境必然被改写。

### 题目3：解析时 topNode 为什么选 blockGroup 而不是 doc

**【标准答案】**
> 因为 `doc` 的内容表达式通常是 `blockGroup+`，至少要有一个块组。直接 parse 成 `doc` 会触发解析器的自动补齐，补得进去就多套一层，补不进去就丢内容。指定 `blockGroup` 等于告诉解析器输入就是块组的子内容。

① **输入的性质**：这一层拿到的是「一篇文章的 HTML 片段」，可能只有一段文字，也可能只是一堆列表。它本身不是完整文档，用完整文档的规则去接，就必须经过一次包装。

② **自动补齐的两种后果**：补齐成功时结构变成 `doc > blockGroup > blockContainer`，`parentNode.child(i)` 拿到的是 `blockGroup` 而不是块容器，循环要多一层，还可能出现块组套块组的异常结构。补齐失败时内容被丢弃，而且不报错。

③ **指定 topNode 的效果**：`parser.parse(htmlNode, { topNode: pmSchema.nodes['blockGroup'].create() })`。`create()` 不带内容，内容由 parse 填。这样直接子节点就是一个个 `blockContainer`，正好一个块一次循环，与 `nodeToBlock` 的入参形状完全对得上。

④ **备选方案为什么没选**：注释里提到 `pmSchema.nodes['doc'].createAndFill()` 加 `context: doc.resolve(3)` 也能走通。`createAndFill` 会补齐必需子节点，`context` 告诉解析器所在位置的上下文，影响依赖父节点的规则比如列表项要知道自己在不在列表里。那条路要自己构造一个合法空文档再 `resolve` 一个位置，代码更绕，所以选了 `topNode` 这条轻的。

**【机制串联】**
HTML 字符串 → `nestedListsToDocStructure` 规范化 → `DOMParser.fromSchema(pmSchema)` → `parse` 带 `topNode: blockGroup.create()` → 解析器把顶层元素逐个塞进块组 → 得到 `blockGroup` 节点 → 按其 `childCount` 循环 → `nodeToBlock` 转块。

**【场景延伸】**
- 导入只有一段文字的 Markdown。答：结果应该是一个块，不是块组套块，验证 topNode 是否生效看这一条最快。
- 导入的 HTML 顶层混着文本节点与元素节点。答：纯文本会被解析器按 schema 的规则包成段落进块组，裸露的元素按 `parseDOM` 匹配，匹配不到的直接丢。

**【追问】**
- `context` 参数解决什么。答：它给解析器一个位置上下文，某些规则需要知道父节点是什么才能决定怎么接，比如列表项。
- 为什么 `create()` 不传内容。答：内容由 parse 过程填充，提前传会被当成已有子节点参与合并。

**【易错】** 以为 parse 成 `doc` 也能跑就没问题。能跑不等于结构对，多出来的一层会让下游循环取错节点。

### 题目4：提升嵌套列表时兄弟节点为什么要反向插入

**【标准答案】**
> 因为插入锚点是同一个固定节点，每次都插在列表紧后面。正序插入时先插进去的会被后插的挤到更靠后，最终顺序整个颠倒。先 `reverse()` 再逐个插，等价于从最后一个开始放到最前。

① **结构为什么要改**：Markdown 转出来的嵌套列表是 `ul > li > ul`，而块模型里子列表是父列表的兄弟。不提升，解析器会按 schema 规则拍平或丢弃子项，层级信息就没了。所以 `liftNestedListsToParent` 要把 `li > ul` 变成 `li + ul`。

② **兄弟节点的归属问题**：原 `li` 里除子列表之外还可能有后续文字，这段文字在 HTML 语义上属于这个列表项的第二段内容。列表被提升走之后，这些兄弟节点会失去归属，所以要先用 `siblingsAfter` 记下来，等列表挪好再重新包成 `li` 插回去。

③ **顺序陷阱的具体机制**：`list.insertAdjacentElement('afterend', li)` 的锚点始终是那个 `list`，每次插入位置都是「紧跟在 list 后面」。正序插第一个时它紧贴 list，插第二个时第二个插在 list 与第一个之间，第一个被挤到后面。反序遍历则每次插的都是当前最靠前的那个，最终顺序与原始顺序一致。

④ **配套的三处细节**：先 `list.remove()` 再摘兄弟节点，保证 `siblingsAfter` 的引用不因结构变化失效；`querySelectorAll` 返回静态 NodeList，遍历过程中 DOM 变化不影响本次集合，所以三层嵌套的两处 `li > ul` 会同时进集合、按文档序在一次遍历里被先后提升，不需要第二轮；空 `li` 清理用 `childNodes.length === 0`，只剩空白文本节点时不会删，会残留空块。

**【机制串联】**
`querySelectorAll('li > ul, li > ol')` 拿到静态集合 → 逐个取 `getChildIndex` 与 `siblingsAfter` → `list.remove()` 摘列表 → 兄弟节点逐个摘除 → `insertAdjacentElement('afterend', list)` 提升 → `siblingsAfter.reverse()` 逐个包 `li` 插回 → 判空删空 `li`。

**【场景延伸】**
- 三层嵌套且每层都带后续文字。答：这是唯一能验证三种顺序是否都写对的用例，检查层级深度与文字归属，缺一项就说明提升或回插错了。
- 兄弟里混着空白文本节点。答：插回时用 `isWhitespaceNode` 跳过，跳过不会改变顺序，因为空白节点本来就不承载内容。

**【追问】**
- 能不能不反转。答：能，改成正序加 `insertBefore` 配 `nextSibling` 推进，但代码更绕，反转是更省事的写法。
- 空 `li` 判断为什么不够严。答：`<li>` 里只剩换行文本时 `childNodes.length` 不是 0，应该判「所有子节点都是空白」，当前实现会留下一个空段落块。

**【易错】** 以为 `insertAdjacentElement` 会自动往后排。锚点固定就意味着后插的更靠前，这类顺序问题不报错，只让结果错乱。

## 验证与边界

可执行的验证路径：

- **语言保留**：导入一段标注 ts 语言的代码围栏（围栏后紧跟语言名），检查块的 `language` 属性是否为 `ts`；改成读 class 应取不到。
- **三层嵌套**：导入三层嵌套列表，检查层级深度是否为 3，每层文字是否归位。
- **后续段落**：列表项下挂一段普通文字，导入后该文字应成为一个独立的块，而不是并进列表项。
- **顶层结构**：导入只有一段文字的 Markdown，结果应是「一个块」，不是「一个块组套一个块」。
- **勾选态**：导入 `- [x] 完成`，块的勾选属性应为真。
- **空 li**：导入 `<li>\n<ul>...</ul>\n</li>`，检查是否残留空块（当前实现会残留）。

边界与失效条件：

- 本篇结论基于当前 `remark` 与 `remark-rehype` 版本，`defaultHandlers` 的形状若变化，`as any` 处会静默出错。
- `liftNestedListsToParent` 的空 `li` 判断用 `childNodes.length === 0`，只剩空白节点时不会删除，会残留空块。
- 自定义 `code` handler 只处理 `code` 节点，`inlineCode` 仍走默认，行内代码的语言标识无从表达（Markdown 本身也没有）。
- 表格合并单元格在 GFM 里没有语法，导入时一定丢失，与实现无关。
- 导入不保留块 id，所有块由 UniqueID 重新生成，引用关系需要业务层自己重建。

## 参考文档

### 标准 API

| API | 用途 | 官方文档 |
|---|---|---|
| `DOMParser.parse` | DOM 到节点树 | [ProseMirror · model](https://prosemirror.net/docs/ref/#model.DOMParser) |
| `element.querySelectorAll` | 静态集合选择 | [MDN · querySelectorAll](https://developer.mozilla.org/zh-CN/docs/Web/API/Element/querySelectorAll) |
| `insertAdjacentElement` | 在锚点前后插入 | [MDN · insertAdjacentElement](https://developer.mozilla.org/zh-CN/docs/Web/API/Element/insertAdjacentElement) |
| `Node.childNodes` | 含文本节点的子列表 | [MDN · childNodes](https://developer.mozilla.org/zh-CN/docs/Web/API/Node/childNodes) |
| `Array.prototype.reverse` | 反向插入前反转顺序 | [MDN · reverse](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Array/reverse) |

### 第三方库

| 库 | 用途 | 官方文档 |
|---|---|---|
| `remark-parse` | Markdown 到 MDAST | [remark-parse](https://github.com/remarkjs/remark/tree/main/packages/remark-parse) |
| `remark-rehype` | MDAST 到 HAST 与 handlers | [remark-rehype](https://github.com/remarkjs/remark-rehype) |
| `remark-gfm` | GFM 扩展 | [remark-gfm](https://github.com/remarkjs/remark-gfm) |
| `mdast-util-to-hast` | 默认 handler 的实现 | [mdast-util-to-hast](https://github.com/syntax-tree/mdast-util-to-hast) |
| `unified` | 管线编排 | [unified · Docs](https://github.com/unifiedjs/unified) |

### 验证工具链

| 工具 | 用途 | 官方文档 |
|---|---|---|
| AST Explorer | 查看 MDAST 与 HAST | [AST Explorer](https://astexplorer.net/) |
| Chrome DevTools · Elements | 观察提升前后的 DOM | [Chrome DevTools](https://developer.chrome.com/docs/devtools/elements) |

## 总结

导入这一层的全部工作可以归成两句话：让解析器只遇到它认识的结构，让映射规则只有一份。

- **管线**：Markdown 经 `remarkParse` 到 `remarkRehype` 到 HTML，再由 `DOMParser` 按 schema 解析。
- **handler**：`code` 必须自定义，语言写 `data-language`，`handlers` 要展开默认表否则其他节点失效。
- **topNode**：选 `blockGroup` 而不是 `doc`，避免自动补齐与多余层级。
- **规范化**：`nestedListsToDocStructure` 把 `li > ul` 提成 `li + ul`，兄弟节点反向插回保序。
- **三种顺序**：文档序、父子序、兄弟序，任何一处弄反都不报错只错乱。
- **有损**：样式、块 id、非列表嵌套回不来，交换格式的选择等于接受这些损失。

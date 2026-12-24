# 深入前端: 飞书文档-文档树的三层节点体系与 schema 约束

## 纲要

- **问题背景**：ProseMirror 默认的扁平段落结构，挂不住块级能力
- **三层结构**：`doc` → `blockGroup` → `blockContainer` → `blockContent` + 可选 `blockGroup`
- **源码走读**：三个自定义节点的 `group`、`content`、`parseHTML`、`renderHTML`
- **为什么外层还要包一层**：`bn-block-outer` 与 `bn-block` 的职责分工
- **schema 三层**：blockContent / inlineContent / style 的边界
- **content 字符串到语义的三次翻译**：`inline*` / `tableRow+` / 空串
- **props 到 DOM 属性**：默认值省略、继承属性跳过、类型化解析
- **位置与 nodeSize**：为什么块的位置计算总要加一减二
- **API 速览**：`Node.create`、`defining`、`priority`、`propsToAttributes`
- **Demo**：可运行的三层结构与 props 序列化复刻
- **项目难点与解决方案 / 面试考点精讲 / 参考文档 / 总结**

---

富文本编辑器做到一定复杂度，卡住人的往往不是语法高亮或者表格，而是文档结构本身。ProseMirror 给的默认骨架是 `doc > paragraph+`，一个扁平的块序列，每个块只有内容和少量属性。这个结构写文章够了，做在线文档不够：块要能拖拽排序、要能在左侧显示菜单、要能折叠、要能带背景色、要能被协同编辑精确定位到某一个块。

这些东西都需要一个稳定的锚点。段落节点本身不能当锚点，因为它会被 split、merge、替换类型，一换就没了。`doc-editor` 的做法是在每个块外面套一层容器节点，把身份和元数据都放在容器上，内容与子块放在里面。这一篇拆的就是这层容器体系，以及它背后的 schema 约束。

## 问题背景

先看默认结构有什么做不到的地方。

```text
doc
├── paragraph  "第一段"
├── paragraph  "第二段"
└── heading    "标题"
```

三个问题是立刻会撞上的：

- **没有身份**。菜单要高亮当前块、拖拽要知道拖的是哪个块、协同要按块合并冲突，都要求块有稳定 id。段落节点没有 id 字段，即使加了，段落变成标题时 id 也丢了。
- **没有深度**。缩进列表本质是块的父子关系，扁平序列只能靠 `indent` 属性模拟，缩进后无法表达「这个块属于上一个大块」。缩进一深，回退、拆分逻辑全部要手写位置推算。
- **没有样式容器**。背景色、行高、内边距这些是块级样式，加在 `<p>` 上会和文字样式混在一起，改一个块的颜色很容易影响它的子块。

所以结构要改成「容器 + 内容 + 子块」的树。ProseMirror 允许自定义 `NodeSpec.content`，这件事在模型层是支持的，难点在解析与渲染的往返一致。

## 架构位置与三层结构

先看全局。三个自定义节点在 `packages/core/src/pm-nodes/` 下，各自一个文件，加起来不到 170 行，但决定了整棵树长什么样。

```mermaid
flowchart TD
    D["doc (topNode)"] --> G["blockGroup"]
    G --> C1["blockContainer (id, depth, color)"]
    C1 --> CB1["blockContent: paragraph"]
    C1 --> G1["blockGroup (可选)"]
    G1 --> C2["blockContainer"]
    G1 --> C3["blockContainer"]
    C2 --> CB2["blockContent: bulletListItem"]
    C3 --> CB3["blockContent: table"]
```

对应到真实文档就是：

```text
doc
└── blockGroup
    ├── blockContainer  id=A
    │   └── blockContent  paragraph    "第一段"
    ├── blockContainer  id=B
    │   ├── blockContent  bulletListItem  "父项"
    │   └── blockGroup
    │       ├── blockContainer id=C
    │       │   └── blockContent bulletListItem "子项一"
    │       └── blockContainer id=D
    │           └── blockContent bulletListItem "子项二"
    └── blockContainer  id=E
        └── blockContent  paragraph    "最后一段"
```

三层各有各的活：

| 节点 | group | content | 职责 |
|---|---|---|---|
| `doc` | 无（`topNode`） | `blockGroup` | 唯一根节点，保证全文只有一个块组 |
| `blockGroup` | `blockGroup` | `blockContainer+` | 同级块的集合，只做分组，不带属性 |
| `blockContainer` | `blockContainer` | `blockContent blockGroup?` | 携带 id、颜色、深度等元数据，管一个块和它的子块 |
| `blockContent` | `blockContent` | 由具体块决定 | 真正的内容载体，段落、标题、表格都在这一层 |

代码摘录会省掉类型名的命名空间前缀（例如统一写成 `DocEditor`、`DocSchema`），逻辑与仓库一致。

这里有个容易看漏的约束：`blockGroup` 的 content 是 `blockContainer+`，加号表示**至少一个**。空文档不能是空 group，删掉最后一个块时必须有兜底节点补上，否则文档结构直接非法。这条约束解释了后面很多边界行为，也是尾部兜底插件存在的原因。

## 源码走读

### doc：只做两件事

```typescript
// packages/core/src/pm-nodes/Doc.ts
export const Doc = Node.create({
    name: 'doc',
    topNode: true,
    content: 'blockGroup',
})
```

`topNode: true` 把它标记为文档根，ProseMirror 保证全文只有一个 `doc`，且不能出现在别处。`content: 'blockGroup'` 把根的直接子节点锁死为一个块组。

为什么不直接让 `doc` 装 `blockContainer+`？因为 `blockGroup` 这一层在渲染上是一个真实 DOM 容器（`.bn-block-group`），侧边菜单、拖拽区域、块间距这些样式需要一个统一的包裹层。如果根节点直接装块，样式要写在 `.ProseMirror` 上，和编辑器外壳的样式纠缠在一起。

### blockGroup：dom 即 contentDOM

```typescript
// packages/core/src/pm-nodes/BlockGroup.ts
export const BlockGroup = Node.create<{
    domAttributes?: DocDOMAttributes
}>({
    name: 'blockGroup',
    group: 'blockGroup',
    content: 'blockContainer+',

    parseHTML() {
        return [
            {
                tag: 'div',
                getAttrs: element => {
                    if (typeof element === 'string') {
                        return false
                    }
                    if (element.getAttribute('data-node-type') === 'blockGroup') {
                        // Null means the element matches, but we don't want to add any attributes to the node.
                        return null
                    }
                    return false
                },
            },
        ]
    },

    renderHTML({ HTMLAttributes }) {
        const blockGroup = document.createElement('div')
        blockGroup.className = mergeCSSClasses('bn-block-group', blockGroupHTMLAttributes.class)
        blockGroup.setAttribute('data-node-type', 'blockGroup')
        // ...
        return {
            dom: blockGroup,
            contentDOM: blockGroup,
        }
    },
})
```

两个细节值得停一下。

`dom` 和 `contentDOM` 是同一个元素。这是 ProseMirror 的常见写法：节点自己不需要外壳包装子节点时，直接让子节点渲染进自己。对比 `blockContainer`，它返回的 `dom` 和 `contentDOM` 是两个不同元素，因为外层要承担样式与定位，内层才是子节点的容器。

`getAttrs` 返回 `null` 而不是 `{}`。源码注释写得很明确：`null` 表示「标签匹配上了，但不要给节点加任何属性」。这是 ProseMirror parse rule 的官方语义：`null` 表示匹配成功但不附加属性。选 `null` 是把「匹配但无属性」这个语义直接写在返回值上，比返回一个空对象更明确，阅读解析规则时不会误以为这里有属性要合并。

### blockContainer：五类属性的唯一落点

```typescript
// packages/core/src/pm-nodes/BlockContainer.ts
const BlockAttributes: Record<string, string> = {
    blockColor: 'data-block-color',
    blockStyle: 'data-block-style',
    id: 'data-id',
    depth: 'data-depth',
    depthChange: 'data-depth-change',
}

export const BlockContainer = Node.create<{
    domAttributes?: DocDOMAttributes
    editor: DocEditor<any, any, any>
}>({
    name: 'blockContainer',
    group: 'blockContainer',
    content: 'blockContent blockGroup?',
    priority: 50,
    defining: true,
    // ...
})
```

`content: 'blockContent blockGroup?'` 是整套设计的核心。一个块 = 必须有内容 + 可选的一层子块组。`blockGroup?` 的问号意味着子块只有一层：子块的子块要新开自己的 `blockContainer`，再带自己的 `blockGroup`，无限嵌套靠这条规则递归出来。

`priority: 50` 解决的是键盘事件的归属。Tiptap 的扩展有优先级，默认值是 100，值越大越先处理。这里的 50 不是抬高，而是把块容器的优先级压到内容节点之下。源码注释只有一句：`Ensures content-specific keyboard handlers trigger first.` 也就是说，在块容器上按 Enter 时，先让默认优先级 100 的具体内容节点（比如代码块、表格单元格）的处理器试一遍，都没接才轮到通用逻辑。如果不把容器优先级压到 100 以下，块级快捷键会抢在内容节点前面，表格里按 Enter 就会插块而不是换行。

`defining: true` 的作用在事务处理层。它告诉 ProseMirror：这个节点的边界是「定义性」的，结构性操作（比如替换内容、粘贴）不要跨过它的边界合并。没有这一条，往块里粘贴内容时，ProseMirror 可能把两个块合并成一个，id 和样式就丢了。

解析与渲染是成对写的一个往返：

```typescript
parseHTML() {
    return [
        {
            tag: 'div',
            getAttrs: element => {
                if (typeof element === 'string') {
                    return false
                }
                const attrs: Record<string, string> = {}
                for (const [nodeAttr, HTMLAttr] of Object.entries(BlockAttributes)) {
                    if (element.getAttribute(HTMLAttr)) {
                        attrs[nodeAttr] = element.getAttribute(HTMLAttr)!
                    }
                }
                if (element.getAttribute('data-node-type') === 'blockContainer') {
                    return attrs
                }
                return false
            },
        },
    ]
}
```

只认 `data-node-type="blockContainer"` 的 `div`，其余 `div` 一律不匹配。这一条把解析收得很紧：`blockOuter` 那层 `div` 上也带着同样的 `data-*` 属性，但它的 `data-node-type` 是 `blockOuter`，所以不会被重复解析成一个块。

### 为什么外层还要再包一层

```typescript
renderHTML({ HTMLAttributes }) {
    const blockOuter = document.createElement('div')
    blockOuter.className = 'bn-block-outer'
    blockOuter.setAttribute('data-node-type', 'blockOuter')
    for (const [attribute, value] of Object.entries(HTMLAttributes)) {
        if (attribute !== 'class') {
            blockOuter.setAttribute(attribute, value)
        }
    }

    const block = document.createElement('div')
    block.className = mergeCSSClasses('bn-block', blockHTMLAttributes.class)
    block.setAttribute('data-node-type', this.name)
    // ...
    blockOuter.appendChild(block)

    return {
        dom: blockOuter,
        contentDOM: block,
    }
}
```

属性被**同时**写到外层和内层，只有 `class` 被排除在外层之外。这样做的实际收益是样式层的解耦：

- `.bn-block-outer` 负责「占位」：块之间的间距、拖拽手柄的定位参照、hover 高亮的作用域。它的尺寸等于整个块（含子块）的尺寸。
- `.bn-block` 负责「内容盒」：圆角、背景、内边距。它的尺寸只等于当前块自身内容。

如果把两者合成一个元素，块间距会侵入背景色区域，鼠标 hover 到子块时父块的高亮范围也会算错。分成两层之后，`blockOuter` 可以用绝对定位的子元素做手柄，`block` 可以自由改动内边距而不影响块间距离。

注意外层不参与解析。`data-node-type="blockOuter"` 是个标记，`parseHTML` 只认 `blockContainer`，所以复制粘贴 HTML 再解析回来时，外层的包裹会自动重建，不会出现两层套两层的嵌套膨胀。

### 位置与 nodeSize

ProseMirror 里所有位置计算都基于 `nodeSize`，规则按节点类型分两种：

```text
容器节点：nodeSize = content.size + 2
文本节点：nodeSize = 文本长度
```

容器节点的加 2 是一个开标签加一个闭标签；文本节点没有子结构，就是文本本身的长度。这个数字直接决定了很多硬编码偏移：

| 场景 | 表达式 | 为什么 |
|---|---|---|
| 块内容起点 | `blockContainer.beforePos + 1` | 跳过 container 的开标签 |
| 块内容终点 | `blockContent.afterPos - 1` | 回到 content 的闭标签之前 |
| 文档末尾 | `doc.nodeSize - 3` | 末尾是 `doc` 与 `blockGroup` 两层闭标签 |
| 判断块是否在文末 | `blockContainer.afterPos === doc.nodeSize - 3` | 最后一个块的结束位置贴着两层闭标签 |

这些偏移不是猜出来的，是照着结构一层层数的。改结构时必须同步改这些常量，否则光标会跳到块外，或者选区越界抛异常。这也是为什么后面写块级快捷键时，每一个判断都要先取 `blockInfo` 再算位置，而不是直接对 `selection.from` 做加减。

## schema 三层

树只是骨架，能放什么内容是 schema 说了算。`doc-editor` 把 schema 分成三层，每层有独立的 spec 集合与运行时 schema：

| 层 | 管什么 | spec 来源 | 典型成员 |
|---|---|---|---|
| blockContent | 块的内容类型 | `blockSpecs` | `paragraph`、`heading`、`codeBlock`、`table` |
| inlineContent | 块内行内内容 | `inlineContentSpecs` | `text`、`link` |
| style | 行内样式标记 | `styleSpecs` | `bold`、`italic`、`underline`、`textColor` |

三层在 `packages/core/src/schema/index.ts` 里分别导出 `createSpec`、`internal`、`types` 三组文件，结构完全对称。这种对称不是审美偏好，而是为了让「spec 定义」和「运行时 schema」能机械地互相推导：

```typescript
// packages/core/src/editor/schema.ts
constructor(opts?: { blockSpecs?: BlockSpecs; inlineContentSpecs?: InlineContentSpecs; styleSpecs?: StyleSpecs }) {
    this.blockSpecs = removeUndefined(opts?.blockSpecs) || defaultBlockSpecs
    this.inlineContentSpecs = removeUndefined(opts?.inlineContentSpecs) || defaultInlineContentSpecs
    this.styleSpecs = removeUndefined(opts?.styleSpecs) || defaultStyleSpecs

    this.blockSchema = getBlockSchemaFromSpecs(this.blockSpecs) as any
    this.inlineContentSchema = getInlineContentSchemaFromSpecs(this.inlineContentSpecs) as any
    this.styleSchema = getStyleSchemaFromSpecs(this.styleSpecs) as any
}
```

`getBlockSchemaFromSpecs` 只做一件事：把 `{ type, config: { content, propSchema } }` 的 spec 表压成 `{ type: config }` 的运行时表。压完之后，判断一个块能不能有子块、有什么属性，不需要再看 Tiptap 那层节点定义，查这张表就够了。

`removeUndefined` 这个辅助函数值得单独说一句。它把传进来的对象里值为 `undefined` 的键删掉，然后才判断要不要用默认值。原因是调用方常常这样传：

```typescript
DocSchema.create({ blockSpecs: myBlocks })
```

此时 `inlineContentSpecs` 是 `undefined`，但如果调用方显式传了 `{ inlineContentSpecs: undefined }`，`||` 判断会走默认值，看起来没问题；坑在于 `Object.keys` 会出现一个值为 `undefined` 的键，后面遍历 spec 表时就会拿到 `undefined.implementation` 直接崩。`removeUndefined` 先把这类键清掉，`||` 才可靠。

## content 字符串到语义的三次翻译

同一个块，它的 `content` 会在三个地方被翻译成不同形态。

第一次是在 Tiptap 节点定义里，写的是 ProseMirror 的 content 表达式：

```typescript
const CodeBlockContent = createStronglyTypedTiptapNode({
    name: 'codeBlock',
    content: 'inline*',
    group: 'blockContent',
    // ...
})
```

第二次是 `createStronglyTypedTiptapNode` 提供的类型收窄。它把 `content` 的类型限定为三个字面量：

```typescript
type StronglyTypedTipTapNode<Name extends string, Content extends 'inline*' | 'tableRow+' | ''> = Node & {
    name: Name
    config: { content: Content }
}
```

第三次是 `createBlockSpecFromStronglyTypedTiptapNode`，把 content 表达式折成对外 API 用的三值语义：

```typescript
// packages/core/src/schema/blocks/internal.ts
content: (node.config.content === 'inline*'
    ? 'inline'
    : node.config.content === 'tableRow+'
      ? 'table'
      : 'none')
```

翻译表如下：

| content 表达式 | 语义 | 对外值 | 含义 |
|---|---|---|---|
| `inline*` | 只放行内内容 | `inline` | 段落、标题、列表项、代码块 |
| `tableRow+` | 只放表格行 | `table` | 表格 |
| `''` | 不放内容 | `none` | 图片、视频、音频、附件这类原子块 |

这层收窄的意义在于类型安全。调用 `editor.updateBlock` 时，如果传的 `type` 是 `image`，TypeScript 会知道它的 `content` 是 `none`，此时再传 `children` 就会编译报错。如果没有这层映射，运行时才发现「图片块不能有子块」，错误就晚了。

## props 到 DOM 属性

块的属性（`propSchema`）最终要落到 HTML 的 `data-*` 上，才能被 CSS 选中、被协同层序列化。这段映射在 `propsToAttributes` 里：

```typescript
// packages/core/src/schema/blocks/internal.ts
Object.entries(propSchema)
    .filter(([name]) => !inheritedProps.includes(name))
    .forEach(([name, spec]) => {
        tiptapAttributes[name] = {
            default: spec.default,
            keepOnSplit: true,
            parseHTML: element => {
                const value = element.getAttribute(camelToDataKebab(name))
                if (value === null) {
                    return null
                }
                // boolean / number 分别解析
            },
            renderHTML: attributes =>
                attributes[name] !== spec.default
                    ? { [camelToDataKebab(name)]: attributes[name] }
                    : {},
        }
    })
```

四条规则，每条都有具体理由：

- **`inheritedProps` 跳过**。`backgroundColor` 和 `textColor` 定义在 `blockContainer` 上，不在 `blockContent` 上。这样容器染色，子块不再重复带一份属性。源码注释写得很直接：`Ensures that they are not redundantly added to a custom block's TipTap node attributes.`
- **默认值不渲染**。`attributes[name] !== spec.default` 才输出。一个文档里大部分块都是默认样式，如果每个块都写 `data-text-alignment="left"`，HTML 体积会膨胀一大截，而且协同层的 diff 会变多。
- **camelCase 转 kebab + data 前缀**。`textAlignment` → `data-text-alignment`，这是 HTML 属性的惯例，也让 CSS 选择器写起来稳定。
- **类型化解析**。`boolean` 只认字符串 `"true"` / `"false"`，其它一律返回 `null`（走默认值）；`number` 用 `parseFloat` 后还要过 `Number.isNaN` 和 `Number.isFinite` 两道。因为 HTML 属性永远是字符串，不做类型化的话 `"0"` 和 `0` 的比较会把整个属性系统搞乱。

`keepOnSplit: true` 是给拆分块用的。光标在块中间按 Enter 拆成两个块时，`backgroundColor`、`textAlignment` 这类属性要跟着复制到新块，否则拆一次颜色就掉一次。

## API 速览

### Node.create 与 content

- 所属库：`@tiptap/core`
- 签名：`Node.create<Options>(config: NodeConfig): Node`
- 关键字段：`name`、`group`、`content`、`priority`、`defining`、`parseHTML`、`renderHTML`

```typescript
import { Node } from '@tiptap/core'

const BlockContent = Node.create({
    name: 'paragraph',
    group: 'blockContent',
    content: 'inline*',
})
```

### group 与 content 的匹配规则

`group` 是「我属于哪个组」，`content` 是「我能装哪些组」。这两者是字符串匹配关系，`blockContainer` 的 `content: 'blockContent blockGroup?'` 表示它接受一个属于 `blockContent` 组的节点和一个可选的 `blockGroup` 组节点。

```typescript
const BlockContainer = Node.create({
    name: 'blockContainer',
    group: 'blockContainer',
    content: 'blockContent blockGroup?',
    defining: true,
    priority: 50,
})
```

### parseHTML 的 getAttrs

- 签名：`getAttrs: (dom: HTMLElement | string) => Record<string, any> | false | null`
- 返回值：`false` 表示不匹配，`null` 表示匹配但不加属性，对象表示匹配并写入属性

```typescript
parseHTML() {
    return [{
        tag: 'div',
        getAttrs: element => {
            if (typeof element === 'string') return false
            if (element.getAttribute('data-node-type') !== 'blockContainer') return false
            return { id: element.getAttribute('data-id') || undefined }
        },
    }]
}
```

### renderHTML 与 DOMOutputSpec

- 签名：`renderHTML(props: { HTMLAttributes: Record<string, any>; node: PMNode }) => DOMOutputSpec`
- 返回值：可以是数组形式 `['div', attrs, 0]`，也可以是对象形式 `{ dom, contentDOM }`

```typescript
renderHTML({ HTMLAttributes }) {
    const outer = document.createElement('div')
    const inner = document.createElement('div')
    outer.appendChild(inner)
    return { dom: outer, contentDOM: inner }
}
```

### createBlockSpecFromStronglyTypedTiptapNode

- 所属模块：`packages/core/src/schema/blocks/internal.ts`
- 签名：`(node, propSchema, requiredExtensions?) => BlockSpec`
- 作用：把 Tiptap 节点与属性表打包成对外可注册的块 spec

```typescript
export const Paragraph = createBlockSpecFromStronglyTypedTiptapNode(ParagraphBlockContent, paragraphPropSchema)

export const Table = createBlockSpecFromStronglyTypedTiptapNode(TableBlockContent, tablePropSchema, [
    TableExtension,
    TableParagraph,
    TableHeader.extend({ content: 'tableContent' }),
    TableCell.extend({ content: 'tableContent' }),
    TableRow,
])
```

第三个参数是 `requiredExtensions`，表格用它挂载列宽插件、行内段落节点、单元格与行节点。这些依赖节点跟着块一起注册，不需要调用方手工拼。

### propsToAttributes

- 签名：`(propSchema: PropSchema) => Attributes`
- 作用：把块属性表翻译成 Tiptap 的 `addAttributes` 返回值

```typescript
{
    textAlignment: {
        default: 'left',
        keepOnSplit: true,
        parseHTML: el => el.getAttribute('data-text-alignment'),
        renderHTML: attrs => attrs.textAlignment !== 'left' ? { 'data-text-alignment': attrs.textAlignment } : {},
    },
}
```

## Demo 简单示例

下面的示例用一个最小实现复刻三层结构、属性序列化与位置计算。它不依赖 ProseMirror，用普通对象模拟节点，重点演示三件事：`nodeSize` 怎么算、`blockContent` 与 `blockGroup` 的互斥关系、默认值为什么不出现在 DOM 属性里。

### 运行说明

把代码保存为 `block-tree-demo.html`，用浏览器直接打开。页面会渲染出模拟的块树，控制台输出每个块的 `beforePos`、`afterPos`、`nodeSize`，右侧面板显示序列化后的 `data-*` 属性（默认值会被省略）。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>三层块结构演示</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; max-width: 860px; }
    .bn-block-group { display: flex; flex-direction: column; gap: 6px; }
    .bn-block-outer { position: relative; }
    .bn-block { border: 1px solid #e3e3e3; border-radius: 6px; padding: 8px 10px; }
    .bn-block[data-block-color='yellow'] { background: #fff8d6; }
    .bn-inline-content { outline: none; }
    .nested { margin-left: 22px; border-left: 2px solid #eee; padding-left: 10px; }
    pre { background: #fafafa; padding: 10px; overflow: auto; }
    h2 { font-size: 16px; margin: 20px 0 8px; }
  </style>
</head>
<body>
  <h2>文档树</h2>
  <div id="root"></div>

  <h2>位置计算</h2>
  <pre id="posOut"></pre>

  <h2>序列化后的属性</h2>
  <pre id="attrOut"></pre>

  <script>
    // 节点模型：只保留演示需要的字段
    // type / content(子节点) / text(行内文本) / props
    const tree = {
      type: 'doc',
      content: [{
        type: 'blockGroup',
        content: [
          { type: 'blockContainer', props: { id: 'A', blockColor: 'yellow' }, content: [
            { type: 'blockContent', blockType: 'paragraph', text: '第一段带黄色背景', props: { textAlignment: 'left' } },
          ]},
          { type: 'blockContainer', props: { id: 'B' }, content: [
            { type: 'blockContent', blockType: 'bulletListItem', text: '父项', props: { textAlignment: 'left' } },
            { type: 'blockGroup', content: [
              { type: 'blockContainer', props: { id: 'C', depth: 1 }, content: [
                { type: 'blockContent', blockType: 'bulletListItem', text: '子项一', props: { textAlignment: 'left' } },
              ]},
              { type: 'blockContainer', props: { id: 'D', depth: 1 }, content: [
                { type: 'blockContent', blockType: 'bulletListItem', text: '子项二', props: { textAlignment: 'center' } },
              ]},
            ]},
          ]},
          { type: 'blockContainer', props: { id: 'E' }, content: [
            { type: 'blockContent', blockType: 'paragraph', text: '最后一段', props: { textAlignment: 'left' } },
          ]},
        ],
      }],
    }

    // nodeSize = 子节点 size 之和 + 2，叶子节点按文本长度算
    function nodeSize(node) {
      if (node.type === 'blockContent') {
        return (node.text ? node.text.length : 0) + 2
      }
      const inner = (node.content || []).reduce((sum, child) => sum + nodeSize(child), 0)
      return inner + 2
    }

    const DEFAULT_PROPS = { textAlignment: 'left', backgroundColor: 'default', textColor: 'default' }

    function camelToDataKebab(name) {
      return 'data-' + name.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase())
    }

    // 默认值不输出，和 propsToAttributes 的 renderHTML 判断一致
    function propsToAttrs(props) {
      const out = {}
      for (const [key, value] of Object.entries(props || {})) {
        if (value === DEFAULT_PROPS[key]) continue
        out[camelToDataKebab(key)] = value
      }
      return out
    }

    const rows = []

    // 渲染 + 记录位置，pos 的推进方式和 ProseMirror 一致
    // 约定：render 的第三个参数是节点自身的 beforePos；
    // 进入容器节点的内容要 +1（跳过开标签），doc 的内容从 0 开始
    function render(node, parentEl, pos) {
      const beforePos = pos
      if (node.type === 'doc') {
        const wrap = document.createElement('div')
        parentEl.appendChild(wrap)
        let cursor = 0
        for (const child of node.content) {
          cursor += render(child, wrap, cursor)
        }
        rows.push({ label: 'doc', beforePos: 0, afterPos: cursor + 2, nodeSize: cursor + 2 })
        return cursor + 2
      }

      if (node.type === 'blockGroup') {
        const group = document.createElement('div')
        group.className = 'bn-block-group'
        group.setAttribute('data-node-type', 'blockGroup')
        parentEl.appendChild(group)
        let cursor = 0
        for (const child of node.content) {
          cursor += render(child, group, beforePos + cursor + 1)
        }
        rows.push({ label: 'blockGroup', beforePos, afterPos: beforePos + cursor + 2, nodeSize: cursor + 2 })
        return cursor + 2
      }

      if (node.type === 'blockContainer') {
        const outer = document.createElement('div')
        outer.className = 'bn-block-outer'
        outer.setAttribute('data-node-type', 'blockOuter')
        const block = document.createElement('div')
        block.className = 'bn-block'
        block.setAttribute('data-node-type', 'blockContainer')
        for (const [attr, value] of Object.entries(propsToAttrs(node.props))) {
          block.setAttribute(attr, value)
        }
        outer.appendChild(block)
        parentEl.appendChild(outer)

        let cursor = 0
        for (const child of node.content) {
          const isGroup = child.type === 'blockGroup'
          if (isGroup) {
            const holder = document.createElement('div')
            holder.className = 'nested'
            block.appendChild(holder)
            cursor += render(child, holder, beforePos + cursor + 1)
          } else {
            cursor += render(child, block, beforePos + cursor + 1)
          }
        }
        rows.push({ label: 'blockContainer ' + (node.props.id || ''), beforePos, afterPos: beforePos + cursor + 2, nodeSize: cursor + 2 })
        return cursor + 2
      }

      // blockContent：内容层，属性落到这一层
      const el = document.createElement('div')
      el.className = 'bn-inline-content'
      el.setAttribute('data-content-type', node.blockType)
      for (const [attr, value] of Object.entries(propsToAttrs(node.props))) {
        el.setAttribute(attr, value)
      }
      el.textContent = node.text || ''
      parentEl.appendChild(el)
      const size = nodeSize(node)
      rows.push({ label: 'blockContent ' + node.blockType, beforePos, afterPos: beforePos + size, nodeSize: size })
      return size
    }

    render(tree, document.getElementById('root'), 0)

    document.getElementById('posOut').textContent = rows
      .map(r => r.label.padEnd(28, ' ') + ' before=' + r.beforePos + '  after=' + r.afterPos + '  nodeSize=' + r.nodeSize)
      .join('\n')

    document.getElementById('attrOut').textContent = document.getElementById('root').innerHTML
      .replace(/></g, '>\n<')
  </script>
</body>
</html>
```

### 代码说明

这段 Demo 对应真实实现的三个判断：

- `nodeSize` 一律是「子节点之和 + 2」，和 ProseMirror 的 `Node.nodeSize` 定义一致。看输出能看到 `blockContainer` 的 `afterPos` 比子节点总长大 2，这就是开闭标签的代价。
- `propsToAttrs` 跳过默认值。第一个块的 `textAlignment` 是 `left`，序列化后没有 `data-text-alignment`；子项二的 `center` 会输出该属性。这直接对应 `renderHTML: attributes => attributes[name] !== spec.default ? {...} : {}`。
- `blockContainer` 只接受一个 `blockContent` 加一个可选 `blockGroup`。Demo 里子块被渲染进 `.nested` 容器，位置在父块内容之后，对应 `content: 'blockContent blockGroup?'` 的顺序约束。

### 技术点总结

- 三层结构：根组、块容器、内容层各管一段职责
- `content` 表达式决定谁能装谁，`blockContainer+` 的加号堵死了空组
- `nodeSize = content.size + 2`，所有位置偏移都从这条公式推出来
- 默认值不入 DOM，继承属性挂在容器层

## 项目难点与解决方案

### 核心难点

- **身份稳定**：块被拆分、合并、换类型时，id 必须跟着走，不能跟着节点重建。
- **结构必填**：`blockGroup` 要求至少一个 `blockContainer`，删除最后一个块会让文档非法。
- **解析往返**：外层 `bn-block-outer` 也带 `data-*` 属性，容易被重复解析成两层块。
- **属性冗余**：默认值全部写进 DOM 会让文档变胖，协同 diff 变多。
- **属性继承污染**：背景色如果挂在内容层，子块会继承父块颜色，缩进段落整片变色。
- **位置硬编码**：块内偏移、文末偏移全是按层级数出来的常量，结构一改就错位。

### 解决方案

- 把 id、颜色、深度放在 `blockContainer` 上，内容节点保持无状态，换类型不丢身份。
- 用 `blockContainer+` 显式表达下限，删除路径上补兜底节点，阻止空组出现。
- `parseHTML` 只匹配 `data-node-type="blockContainer"`，外层标记用 `blockOuter` 区分，往返不膨胀。
- `renderHTML` 里判断值是否等于默认值，相等就不输出属性。
- `inheritedProps` 把 `backgroundColor`、`textColor` 排除出内容层属性表，只留在容器层。
- 位置统一从 `getBlockInfoFromSelection` 取 `beforePos` / `afterPos`，不在业务代码里手算。

### 广度

覆盖了从节点定义、schema 推导、属性映射到位置计算的完整链路，同时给出解析与渲染的往返约束。表格块、代码块、列表块都建立在这套结构上，任何新块只要遵守 `group: 'blockContent'` 就能接入。

### 深度

细节落在几个容易被忽略的地方：`getAttrs` 返回 `null` 与 `{}` 的语义差别、`priority: 50` 如何影响键盘事件归属、`defining: true` 为什么能挡住跨块合并、`removeUndefined` 解决的是哪一类 `undefined` 键问题。这些不是文档里能查到的结论，是从源码行为反推的。

### 复杂度

- **结构复杂度**：三层节点加三层 schema，理解成本主要在「谁属于哪个 group」这张匹配表上。
- **位置复杂度**：所有偏移都是 O(1) 计算，但依赖结构不变；结构一旦扩展，常量要重算。
- **渲染复杂度**：每个块固定两层 DOM，块数 n 的文档有 2n 个块级元素，样式选择器要按这个前提写。

## 面试考点精讲

### 题目一：为什么要在段落外面再套一层 `blockContainer`，直接给段落加 id 不行吗

**【标准答案】**

> 因为身份必须绑在类型不变的节点上，而内容节点的类型会随格式变化被整体替换，id 挂上去就会丢。

① **节点会被换掉**：段落变标题、变列表项走的是 `setBlockType`，本质是删除旧节点、插入新节点，节点上的 attrs 全部重置，挂在上面的 id 也随之消失。
② **职责分层**：`blockContainer` 承载 id、背景色、深度这类「块的元信息」，`blockContent` 只承载排版，换类型时只有内容层被替换，容器原地不动。
③ **谁在消费这个锚点**：拖拽排序的落点、侧边菜单的高亮、协同按块合并冲突，都需要一个块级稳定标识，逐帧重算的 DOM 位置不能当锚点用。
④ **代价**：文档深度多一层，所有位置计算要加偏移，`nodeSize` 的 `+2` 层层叠加，文末、块首的常量全部依赖结构不变。

**【机制串联】**

用户改块类型 → `setBlockType` 替换 `blockContent` 子节点 → `blockContainer` 的 attrs 原样保留 → `getBlockInfoFromSelection` 用 `beforePos` 重新定位 → id 不变，协同端识别为同一块的属性变更。

**【场景延伸】**

- 如果硬把 id 挂在段落上，标题转列表时协同端会理解成「删除一个块 + 新增一个块」，撤销栈里也会多出两步，历史记录直接错位。
- 如果不想多这一层，另一个做法是把块 id 存进 `blockGroup` 的旁挂数组，但这样 id 与节点解绑，`cut` 之后无法自动跟随，反而更脆。

**【追问】**

- 容器上为什么还要存 `depth`？答：缩进宽度和拖拽落点都要用，按结构每次遍历算代价更高，代价是结构调整时要同步维护这个冗余字段。
- 为什么不用 attrs 存 `parentId` 来表达层级？答：ProseMirror 的层级就是文档结构本身，再存一份指针会出现两份真相，剪切粘贴之后指针必然失效。

**【易错】** 把理由答成「方便加样式」。真正的理由是节点身份在类型变化时必须稳定，样式只是顺带的好处。

### 题目二：`content: 'blockContent blockGroup?'` 解决了什么问题，问号去掉会怎样

**【标准答案】**

> 它把「一个块 = 一份内容 + 至多一份子块组」写成 schema 级不变量，而不是散落在各个命令里的口头约定。

① **语法含义**：空格表示顺序，`?` 表示 0 或 1，`+` 表示 1 以上，`*` 表示 0 以上；这里读作「先有内容，后跟可选的子块组」。
② **嵌套从哪来**：`blockGroup` 只包一层 `blockContainer`，深层嵌套靠子块自己的 `blockContainer` 再挂一个 `blockGroup` 递归出来，不是靠一个组装下所有层级。
③ **去掉问号的后果**：每个叶子段落也被强制要求带子块组，而组内是 `blockContainer+` 至少一个，于是叶子上得挂一个空组，空组又非法，文档直接建不起来。
④ **换成 `*` 的后果**：`*` 与 `?` 一样允许零个子块组，空的 `blockGroup` 依然会被其自身 `content: 'blockContainer+'` 的约束在建模阶段拒绝，并不会出现「空壳组」；真正的差别是 `*` 允许同一个容器下出现多个 `blockGroup`，破坏「一个块至多一层子块组」的结构不变量，schema 校验与渲染层一一对应的约定随之失效。

**【机制串联】**

`doc` → `blockGroup`（`content: 'blockContainer+'`）→ `blockContainer`（`content: 'blockContent blockGroup?'`）→ 子块再次进入同一形状，schema 在事务阶段就拒绝一切不符合该形状的文档。

**【场景延伸】**

- 如果改成 `blockGroup+`，所有叶子块被迫挂空组，文档体积膨胀，每个空组还要额外的空态校验与渲染判断。
- 如果既想允许无子块、又不想用 `?`，就只能在每条删除命令里补兜底节点，兜底逻辑分散，漏一条就会产生非法文档。

**【追问】**

- `blockGroup` 为什么用 `+` 而不是 `*`？答：把「至少一个块」变成 schema 不变量，删掉最后一个块时事务会被拒绝，错误暴露在写操作现场，而不是等到渲染。
- 嵌套深度靠什么限制？答：靠结构递归天然限制，没有全局深度上限；渲染缩进读的是容器上的 `depth` 属性。

**【易错】** 把嵌套说成「一个 group 装所有层级」。实际是每层各有一个 group，靠 `blockContainer` 递归，这是 schema 能表达嵌套的根本原因。

### 题目三：`propsToAttributes` 为什么把默认值从 DOM 属性里省掉，代价是什么

**【标准答案】**

> 省掉默认值能压缩序列化体积、缩小协同 diff 面，代价是默认值一旦变更就变成一次隐式的全局迁移。

① **机制**：`renderHTML` 判断属性值是否等于 `spec.default`，相等返回空对象不写 DOM；`parseHTML` 读不到属性就回落到 `default`，解析与渲染往返仍然一致。
② **体积收益**：1000 个块就少 1000 个属性，序列化产物更小，协同层的变更面同步变小。
③ **协同收益**：默认值不落盘，意味着「改回默认」是一次属性删除而不是写入，合并时更容易判定为无实质变更。
④ **代价**：默认值修改，比如默认对齐从 `left` 改成 `justify`，会让所有没写属性的历史块同时改变显示，且没有任何迁移记录可查。

**【机制串联】**

节点 attrs → `renderHTML` 与 `default` 判等 → 相等返回 `{}` 不写属性 → 产物变小 → 读档时 `parseHTML` 取不到值 → 回落到 `default`，两端用同一份声明保证等价。

**【场景延伸】**

- 如果默认值非改不可，做法是引入 schema 版本号，读档时按版本把隐式默认补写成显式属性再升级，而不是直接改 `default` 了事。
- 如果是协同场景，改 `default` 前必须等服务端迁移完成，否则新旧客户端对同一份文档会渲染出不同结果。

**【追问】**

- 为什么不靠 CSS 给容器定默认对齐？答：CSS 只影响渲染，改不了文档数据；对齐要参与导出、粘贴、协同，必须落在 attrs 里。
- 省默认值会不会导致读档丢属性？答：不会，缺失即默认；前提是 props 声明与 `renderHTML` 用同一份默认值，不能各写一份字面量。

**【易错】** 只答「省体积」。协同 diff 变小、默认值迁移这两个连带后果才是本题的区分点。

## 参考文档

### 标准 API

| API | 用途 | 官方文档 |
|---|---|---|
| `document.createElement` | 构造 `bn-block` 与 `bn-block-outer` 两层 DOM | [MDN · createElement](https://developer.mozilla.org/zh-CN/docs/Web/API/Document/createElement) |
| `Element.setAttribute` | 把 props 写成 `data-*` 属性 | [MDN · setAttribute](https://developer.mozilla.org/zh-CN/docs/Web/API/Element/setAttribute) |
| `Object.entries` | 遍历属性表与属性对象 | [MDN · Object.entries](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Object/entries) |
| `Number.isFinite` | 属性为数字时的合法性校验 | [MDN · Number.isFinite](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Number/isFinite) |

### 第三方库

| 库 | 用途 | 官方文档 |
|---|---|---|
| `@tiptap/core` | `Node.create`、`defining`、`priority`、`keepOnSplit` | [Tiptap · 自定义节点](https://tiptap.dev/docs/editor/extensions/custom-extensions/create-new/node) |
| `prosemirror-model` | `NodeSpec.content`、`Node.nodeSize`、`DOMOutputSpec` | [ProseMirror · model](https://prosemirror.net/docs/ref/#model) |
| `prosemirror-model` | content 表达式语法 | [ProseMirror · 文档结构](https://prosemirror.net/docs/guide/#doc) |
| `typescript` | `StronglyTypedTipTapNode` 的字面量收窄 | [TypeScript · 字面量类型](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#literal-types) |

### 验证工具链

| 工具 | 用途 | 官方文档 |
|---|---|---|
| ProseMirror 官方示例 | 对照 `content` 表达式行为 | [ProseMirror · 示例](https://prosemirror.net/examples/) |

## 总结

这套三层节点体系的取舍很清楚：用一层结构节点换块级能力的可控性，用 schema 约束换运行时安全。

- **结构**：`doc` 只装一个 `blockGroup`，`blockGroup` 装至少一个 `blockContainer`，`blockContainer` 装一份内容加可选子块组，递归出无限层级。
- **渲染**：`blockContainer` 返回 `{ dom: blockOuter, contentDOM: block }`，外层管占位与手柄定位，内层管内容盒样式。
- **解析**：只认 `data-node-type="blockContainer"`，外层 `blockOuter` 不参与解析，粘贴往返不会套娃。
- **schema 三层**：blockContent 管块内容，inlineContent 管行内节点，style 管行内标记，三组 spec 结构对称便于互相推导。
- **content 三值**：`inline*` 折成 `inline`，`tableRow+` 折成 `table`，空串折成 `none`，让类型层能提前挡住非法子节点。
- **属性映射**：默认值不落 DOM，继承属性只挂容器，数字与布尔走类型化解析。
- **位置**：`nodeSize = content.size + 2` 是所有偏移计算的源头，块内偏移加一、文末偏移减三，全部由此推出。

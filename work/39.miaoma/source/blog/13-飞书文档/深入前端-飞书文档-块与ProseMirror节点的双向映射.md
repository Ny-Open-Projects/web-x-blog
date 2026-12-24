# 深入前端: 飞书文档-块与 ProseMirror 节点的双向映射

## 纲要

- **两套模型**：块是给业务 API 的，节点是给 ProseMirror 的，中间必须有翻译层
- **块到节点**：`id` 兜底、内容四分支、子块递归、空子块不建 `blockGroup`
- **props 的双重挂载**：为什么属性同时落在容器与内容节点上
- **节点到块**：四类属性分流，链接是最大的不对称
- **mark 与 inline content**：ProseMirror 用 mark 表达链接，块模型用节点表达
- **hardBreak 的折叠**：没有对应块类型时折成换行字符
- **表格的 colspan 缺口**：`colwidth` 只取第一个值的原因
- **选区碎片**：`fragmentToBlocks` 要处理「从 blockGroup 开始」的畸形结构
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

编辑器有两个世界。上层是块：一个 JSON 对象，带 `type`、`props`、`content`、`children`，业务代码用它读文档、写文档、调命令。下层是 ProseMirror 节点：一棵带 `nodeSize`、带 marks、带 schema 约束的树，视图和事务用它。

两个世界必须能来回翻译。上层的 `insertBlocks` 要把块变成节点塞进事务；下层的 `editor.document` 要把节点树变回块给业务读。翻译层就是两个函数：`blockToNode` 与 `nodeToBlock`。

这一层看起来是机械的字段搬运，实际有三处不平凡：属性挂在哪一层、链接怎么表达、结构畸变怎么兜。本篇拆这三处。

代码摘录会省掉类型名与文件名的命名空间前缀（统一写成 `DocSchema`），逻辑与仓库一致。

## 块到节点

```typescript
// packages/core/src/api/nodeConversions/blockToNode.ts
export function blockToNode(block: PartialBlock<any, any, any>, schema: Schema, styleSchema: StyleSchema) {
    let id = block.id

    if (id === undefined) {
        id = UniqueID.options.generateID()
    }

    const contentNode = blockOrInlineContentToContentNode(block, schema, styleSchema)

    const children: Node[] = []

    if (block.children) {
        for (const child of block.children) {
            children.push(blockToNode(child, schema, styleSchema))
        }
    }

    const groupNode = schema.nodes['blockGroup'].create({}, children)

    return schema.nodes['blockContainer'].create(
        {
            id: id,
            ...block.props,
        },
        children.length > 0 ? [contentNode, groupNode] : contentNode
    )
}
```

四个决定，逐个看。

**第一，`id` 兜底用 `UniqueID.options.generateID()`。**

块可能没有 id（业务侧新建块时不需要关心 id）。这里不抛错而是现造一个。注意它用的是 `UniqueID.options.generateID`，也就是**同一个插件的配置**，而不是另找一个 id 生成器。这样「命令层造的 id」与「插件补的 id」格式一致，不会出现两种 id 混在一份文档里。

这也解释了一个问题：为什么拆分块时可以把 id 置空。因为这里会兜底，任何缺失 id 的块在转节点时都会得到一个。

**第二，内容有四个分支。**

```typescript
if (!block.content) {
    contentNode = schema.nodes[type].create(block.props)
} else if (typeof block.content === 'string') {
    const nodes = inlineContentToNodes([block.content], schema, styleSchema)
    contentNode = schema.nodes[type].create(block.props, nodes)
} else if (Array.isArray(block.content)) {
    const nodes = inlineContentToNodes(block.content, schema, styleSchema)
    contentNode = schema.nodes[type].create(block.props, nodes)
} else if (block.content.type === 'tableContent') {
    const nodes = tableContentToNodes(block.content, schema, styleSchema)
    contentNode = schema.nodes[type].create(block.props, nodes)
} else {
    throw new UnreachableCaseError(block.content.type)
}
```

字符串和数组两种输入都走 `inlineContentToNodes`，区别只是有没有样式。字符串被包成 `[block.content]` 交给同一个函数，因为 `inlineContentToNodes` 期望的是 `InlineContent[]`，纯字符串要转成一个无样式的文本节点。这是「一个入口两种写法」的常见处理：宽度上收一次，逻辑只有一份。

`tableContent` 走独立分支，因为表格的内容不是行内内容而是二维结构，要经过 `tableContentToNodes` 逐行逐格构造。

最后那个 `throw new UnreachableCaseError(block.content.type)` 是穷尽性检查。`UnreachableCaseError` 的构造函数接受 `never` 类型参数，如果四种分支之外还有第七种 `content.type`，编译期就会报错。运行时抛错只是兜底。

**第三，子块递归，然后无条件建 `blockGroup`。**

```typescript
const groupNode = schema.nodes['blockGroup'].create({}, children)
```

注意这行在 `if (block.children)` 之外，也就是说即使没有子块，也会创建一个空的 `blockGroup` 节点对象。但下面：

```typescript
children.length > 0 ? [contentNode, groupNode] : contentNode
```

只有当子节点非空时，`groupNode` 才被放进容器。没有子块时容器只有 `contentNode` 一个孩子。

这个写法多造了一个不用的节点对象，但换来了代码结构清晰：`groupNode` 始终有定义，不必在拼接时判空。代价可以忽略（空节点的创建几乎零成本，且会被 GC）。收益是 `[contentNode, groupNode]` 这个表达式的形状与「有子块」时的结构完全一致，读代码时不用在脑子里分支。

**第四，props 同时挂在容器与内容节点上。**

```typescript
return schema.nodes['blockContainer'].create(
    {
        id: id,
        ...block.props,
    },
    ...
)
```

`block.props` 被展开到 `blockContainer` 上，而 `contentNode` 创建时也用了 `block.props`：

```typescript
contentNode = schema.nodes[type].create(block.props, nodes)
```

同一份属性挂了两处。为什么？

因为读的时候按属性类型分流：文本对齐、背景色这类「容器级」属性从容器读，行内样式、语言标识这类「内容级」属性从内容节点读。写的时候为了简单，一次全挂上，让读取方按需取。这是「宽写严读」：写入路径不判断属性归属，读取路径按 schema 声明取对应位置。

代价是 DOM 上会出现重复属性。比如一个块同时有 `textAlignment`，容器的 DOM 与内容的 DOM 都可能带 `data-text-alignment`。视觉上没问题（值相同），但做 DOM 断言时要注意别被重复命中。

```mermaid
graph TD
    A["PartialBlock<br/>type / props / content / children"] --> B{"content 类型?"}
    B -->|"无"| C["create(props)"]
    B -->|"string"| D["inlineContentToNodes([string])"]
    B -->|"数组"| E["inlineContentToNodes(array)"]
    B -->|"tableContent"| F["tableContentToNodes"]
    D --> G["create(props, nodes)"]
    E --> G
    F --> G
    C --> H["contentNode"]
    G --> H
    A --> I["递归 children"]
    I --> J["groupNode"]
    H --> K["blockContainer.create({id, ...props}, children)"]
    J --> K
```

## 节点到块

反方向的复杂度不在字段搬运，在「一个节点里的信息要分到几个桶」。

`contentNodeToInlineContent` 是这个分流最典型的例子：

```typescript
// packages/core/src/api/nodeConversions/nodeToBlock.ts
export function contentNodeToInlineContent<I extends InlineContentSchema, S extends StyleSchema>(
    contentNode: Node,
    inlineContentSchema: I,
    styleSchema: S
) {
    const content: InlineContent<any, S>[] = []
    let currentContent: InlineContent<any, S> | undefined = undefined

    // Most of the logic below is for handling links because in ProseMirror links are marks
    // while in Doc links are a type of inline content
    contentNode.content.forEach(node => {
        if (node.type.name === 'hardBreak') {
            if (currentContent) {
                if (isStyledTextInlineContent(currentContent)) {
                    currentContent.text += '\n'
                } else if (isLinkInlineContent(currentContent)) {
                    currentContent.content[currentContent.content.length - 1].text += '\n'
                } else {
                    throw new Error('unexpected')
                }
            } else {
                currentContent = {
                    type: 'text',
                    text: '\n',
                }
            }
        }
        // ...
    })
}
```

源码注释把那句话写得很明白：**ProseMirror 里链接是 mark，块模型里链接是一种行内内容类型**。

这是两种模型的根本差异。ProseMirror 的 mark 是「附加在文本上的标记」，一段文字可以同时有 `bold` 和 `link`，两个 mark 叠加在同一些字符上。块模型的 `InlineContent` 是「节点」，链接节点自己包含子内容（里面的文字），加粗是链接内部文字的样式。

同一个 `<a><strong>点这里</strong></a>`，在两边的表达是：

- ProseMirror：一个 text 节点「点这里」，带 `link` mark 与 `bold` mark。
- 块模型：一个 `link` 类型的 inline content，`content` 是一个 text inline content，`styles: { bold: true }`。

转换时必须把 mark 拆成节点。具体做法是：遍历节点，遇到带 link mark 的文本时，开一个新的 `link` 容器，把后续同 link 的文本都塞进去，直到 link mark 变化或文本结束。

这就是为什么注释说「大部分逻辑都是为了处理链接」。硬换行、样式、普通文本的分支都很短，链接要维护一个「当前打开着的链接容器」的状态。

## hardBreak 的折叠

ProseMirror 有 `hardBreak` 节点（`<br>`），块模型没有对应的 `InlineContent` 类型。处理方式是把换行字符追加到前一段文本的末尾：

```typescript
if (isStyledTextInlineContent(currentContent)) {
    currentContent.text += '\n'
} else if (isLinkInlineContent(currentContent)) {
    currentContent.content[currentContent.content.length - 1].text += '\n'
}
```

链接里的换行要追加到链接最后一个子内容上，因为换行发生在链接内部。这是一个容易写错的地方：如果统一追加到「顶层 currentContent」，链接里的换行会跑到链接外面，块的文本内容就不对了。

`else { throw new Error('unexpected') }` 那一支说明作者认为「第三种 inline content 类型」不应该存在，或者存在时没有想好怎么处理。这是保守写法：宁可抛错也不猜。

## 表格的 colwidth 缺口

```typescript
if (index === 0) {
    rowNode.content.forEach(cellNode => {
        // The colwidth array should have multiple values when the colspan of a
        // cell is greater than 1. However, this is not yet implemented so we
        // can always assume a length of 1.
        ret.columnWidths.push(cellNode.attrs.colwidth?.[0] || undefined)
    })
}
```

`colwidth` 在 ProseMirror 里是一个数组，因为一个单元格跨越 N 列时，宽度要按列分别记录。但这里的实现只取第一个值，注释明确写了「合并单元格还没实现，所以长度一定是 1」。

这是一个诚实的缺口标注，而不是 bug 掩盖。它意味着：

- 表格宽度信息只能表达「一列一个值」。
- 如果将来支持合并，这个函数要改，且 `TableContent` 的结构也要跟着改（`columnWidths` 现在是扁平数组）。
- 从块转回节点时（`tableContentToNodes`）也按长度 1 处理，两侧对称。

这种「先锁死一侧的能力，另一侧跟着锁」的做法在有明确路线图时是对的。风险是：合并功能上线时，`columnWidths` 这个字段的语义变了，所有持久化的旧文档都要迁移。

## 选区碎片的结构畸变

`fragmentToBlocks` 处理的是「用户选中一段内容」这个场景，输入是一个 `Fragment`（选区内容），不是一个完整的节点树。碎片可能从任何位置开始，于是可能出现一种畸形的结构：

```typescript
fragment.descendants(node => {
    if (node.type.name === 'blockContainer') {
        if (node.firstChild?.type.name === 'blockGroup') {
            // selection started within a block group
            // in this case the fragment starts with:
            // <blockContainer>
            //   <blockGroup>
            //     <blockContainer ... />
            //     <blockContainer ... />
            //   </blockGroup>
            // </blockContainer>
            //
            // instead of:
            // <blockContainer>
            //   <blockContent ... />
            //   <blockGroup>
            //     <blockContainer ... />
            //     <blockContainer ... />
            //   </blockGroup>
            // </blockContainer>
            //
            // so we don't need to serialize this block, just descend into the children of the blockGroup
            return true
        }
        blocks.push(nodeToBlock(node, schema.blockSchema, schema.inlineContentSchema, schema.styleSchema))
        // don't descend into children, as they're already included in the block returned by nodeToBlock
        return false
    }
    return true
})
```

正常结构是「容器 > 内容 + 块组」。选区从块组内部开始时，碎片的第一层容器只剩一个块组，没有内容节点：

```html
<blockContainer>
  <blockGroup>
    <blockContainer>...</blockContainer>
    <blockContainer>...</blockContainer>
  </blockGroup>
</blockContainer>
```

这个外层容器是「不完整」的：它代表的那个块只被选中了一部分（只选了它的子块）。如果把它也转成块，会得到一个「没有内容的空块，下面挂着若干子块」，这个块在原始文档里其实是用户没选中的。

所以这里返回 `true`，表示「继续往下遍历，但当前这个容器不转块」。子容器各自转成块，扁平地推进结果数组。

注意 `descendants` 的回调返回值语义容易搞混：

- 返回 `true`：继续遍历，包括子节点。
- 返回 `false`：停止遍历整棵树（不是「不遍历子节点」）。
- 想「遍历子节点但不遍历当前节点的其他内容」，ProseMirror 没有直接支持，只能用 `descendants` 配合自己的判断。

那 `return false` 表示「停止整棵树」？在 `descendants` 里返回 `false` 的语义是「停止遍历整个子树并终止递归」，也就是提前结束。而注释说 `don't descend into children`，这是作者的理解，实际行为是「终止整个遍历」。

这里有一个真实的隐患：如果选中的是多个块，第一个块转完之后 `return false` 会终止整个遍历，后面的块就拿不到了。但因为 `descendants` 是深度优先且按文档顺序，遇到第一个 `blockContainer` 就返回 `false`，确实会漏掉后续块。

除非……`fragment.descendants` 的语义是「返回 false 则不进入该节点的子节点，但继续兄弟节点」。查 ProseMirror 文档：`Node.descendants(f)` 里 `f` 返回 `false` 时「不再进入该节点的子节点」，但兄弟节点仍会被访问。`Node.nodesBetween` 的注释是「return false to stop」，而 `descendants` 的实现是：

```js
descendants(f) {
  for (let i = 0, pos = 0; i < this.content.size; i++) {
    let child = this.content.content[i], end = pos + child.nodeSize
    if (f(child, pos) !== false && child.content.size) child.descendants(...)
    pos = end
  }
}
```

返回 `false` 只是跳过子节点递归，兄弟继续。所以注释的理解是对的，没有隐患。这一点值得澄清，因为很多资料把它说成「终止遍历」。

```mermaid
graph TD
    A["Fragment 选区内容"] --> B{"遍历到 blockContainer"}
    B --> C{"firstChild 是 blockGroup?"}
    C -->|"是：选区从块组开始"| D["不转块，继续遍历子节点"]
    C -->|"否：正常块"| E["nodeToBlock 转成块"]
    E --> F["跳过子节点（已包含在块里）"]
    D --> G["子容器各自转块"]
    F --> H["块数组"]
    G --> H
```

## 往返一致性边界

`blockToNode` 与 `nodeToBlock` 不是严格互逆。列清楚：

| 输入 → 输出 → 输入 | 一致? | 原因 |
|---|---|---|
| 块无 id → 节点 → 块 | 不一致 | 节点上有了新生成的 id |
| 块有 children → 节点 → 块 | 一致 | 递归保持结构 |
| 块无 children → 节点 → 块 | 一致 | 不建块组，回来也没有 children |
| 带 link 的文本 → 节点 → 块 | 一致 | mark 与 inline content 双向可转 |
| 含 hardBreak → 节点 → 块 | 折损 | 变成 `\n` 字符，再转回去是文本换行不是 `<br>` |
| 合并单元格 → 节点 → 块 | 不支持 | `colwidth` 只取第一个值 |
| 块 props 含未声明属性 | 丢 | `create` 只接受 schema 声明的 attrs |

最后一行值得展开。`schema.nodes[type].create(block.props)` 会把 `props` 当作 attrs 传进去，ProseMirror 只保留 schema 里声明过的 attr，多余的会被忽略（不报错）。所以业务侧给块塞一个 schema 没声明的属性，写进节点就消失了，再读回来也没有。这类「静默丢弃」在调试时很难发现，因为 `insertBlocks` 的返回值里也没有。

## API 速览

### blockToNode

- 所属模块：`packages/core/src/api/nodeConversions/blockToNode.ts`
- 签名：`blockToNode(block: PartialBlock, schema: Schema, styleSchema: StyleSchema): Node`
- 语义：块转容器节点，缺 id 时用 `UniqueID.options.generateID()` 补

```typescript
const node = blockToNode({ type: 'paragraph', content: 'hi' }, schema, styleSchema)
```

### nodeToBlock

- 所属模块：`packages/core/src/api/nodeConversions/nodeToBlock.ts`
- 签名：`nodeToBlock(node, blockSchema, icSchema, styleSchema, blockCache?): Block`
- 语义：容器节点转块，属性按 schema 分流到块与内容

```typescript
const block = nodeToBlock(containerNode, bSchema, iSchema, sSchema)
```

### contentNodeToInlineContent

- 所属模块：同上
- 签名：`contentNodeToInlineContent(contentNode: Node, icSchema, styleSchema): InlineContent[]`
- 语义：把链接 mark 拆成链接节点，把 `hardBreak` 折成换行字符

```typescript
const ic = contentNodeToInlineContent(contentNode, iSchema, sSchema)
```

### contentNodeToTableContent

- 所属模块：同上
- 签名：`contentNodeToTableContent(contentNode: Node, icSchema, styleSchema): TableContent`
- 语义：逐行逐格读取，`columnWidths` 只取每列第一个值

```typescript
const table = contentNodeToTableContent(tableNode, iSchema, sSchema)
```

### fragmentToBlocks

- 所属模块：`packages/core/src/api/nodeConversions/fragmentToBlocks.ts`
- 签名：`fragmentToBlocks(fragment: Fragment, schema: DocSchema): Block[]`
- 语义：把选区碎片转成块数组，跳过「只含块组的畸形容器」

```typescript
const blocks = fragmentToBlocks(view.state.selection.content().content, editor.schema)
```

### inlineContentToNodes

- 所属模块：`packages/core/src/api/nodeConversions/blockToNode.ts`
- 签名：`inlineContentToNodes(inlineContent: InlineContent[], schema, styleSchema): Node[]`
- 语义：行内内容转文本节点，链接节点转成带 mark 的文本

```typescript
const nodes = inlineContentToNodes([{ type: 'text', text: 'hi', styles: {} }], schema, styleSchema)
```

## Demo 简单示例

这个示例实现块模型与简化节点树之间的双向映射，重点演示两处不对称：链接（mark 与节点）和硬换行（节点与字符）。

### 运行说明

保存为 `block-node-mapping-demo.html`，浏览器打开。页面上有两个文本区，左边是块 JSON，右边是节点树 JSON。点「块转节点」与「节点转块」来回转换，观察链接与换行的形态差异。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>块与节点的双向映射</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; }
    .wrap { display: flex; gap: 16px; }
    .pane { flex: 1; }
    textarea { width: 100%; height: 260px; font-family: ui-monospace, monospace; font-size: 12px; }
    button { padding: 6px 12px; margin: 0 6px 8px 0; cursor: pointer; }
    .hint { font-size: 12px; color: #666; margin-bottom: 4px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="pane">
      <div class="hint">块 JSON</div>
      <textarea id="blocks"></textarea>
      <button id="toNode">块转节点</button>
    </div>
    <div class="pane">
      <div class="hint">节点树 JSON</div>
      <textarea id="nodes"></textarea>
      <button id="toBlock">节点转块</button>
    </div>
  </div>

  <script>
    const INIT_BLOCKS = [
      {
        type: 'paragraph',
        props: { textAlignment: 'left' },
        content: [
          { type: 'text', text: '访问 ', styles: {} },
          { type: 'link', href: 'https://example.com', content: [{ type: 'text', text: '示例站点', styles: { bold: true } }] },
          { type: 'text', text: ' 并换行\n第二行', styles: {} },
        ],
        children: [],
      },
      {
        type: 'bulletListItem',
        props: {},
        content: '列表项',
        children: [
          { type: 'paragraph', props: {}, content: '子块', children: [] },
        ],
      },
    ]

    let seq = 0
    const genId = () => 'id_' + (++seq)

    // 块转节点：链接拆成带 mark 的文本，children 为空不建 blockGroup
    function blockToNode(block) {
      const id = block.id || genId()

      let contentNodes = []
      let hasHardBreak = false

      if (typeof block.content === 'string') {
        contentNodes = [{ type: 'text', text: block.content, marks: [] }]
      } else if (Array.isArray(block.content)) {
        for (const ic of block.content) {
          if (ic.type === 'text') {
            const parts = ic.text.split('\n')
            parts.forEach((p, i) => {
              if (i > 0) { contentNodes.push({ type: 'hardBreak' }); hasHardBreak = true }
              if (p) contentNodes.push({ type: 'text', text: p, marks: [] })
            })
          } else if (ic.type === 'link') {
            for (const inner of ic.content) {
              const marks = [{ type: 'link', attrs: { href: ic.href } }]
              if (inner.styles && inner.styles.bold) marks.push({ type: 'bold' })
              contentNodes.push({ type: 'text', text: inner.text, marks })
            }
          }
        }
      }

      const children = (block.children || []).map(blockToNode)
      const container = {
        type: 'blockContainer',
        attrs: { id, ...block.props },
        content: [contentNodes],
      }
      if (children.length > 0) {
        container.content.push({ type: 'blockGroup', content: children })
      }
      return container
    }

    // 节点转块：带 link mark 的连续文本合并成链接节点，hardBreak 折成换行
    function nodeToBlock(node) {
      const blocks = []
      const inlineNodes = node.content[0] || []

      const inlineContent = []
      let currentLink = null

      for (const n of inlineNodes) {
        if (n.type === 'hardBreak') {
          if (currentLink) {
            const last = currentLink.content[currentLink.content.length - 1]
            last.text += '\n'
          } else if (inlineContent.length && inlineContent[inlineContent.length - 1].type === 'text') {
            inlineContent[inlineContent.length - 1].text += '\n'
          } else {
            inlineContent.push({ type: 'text', text: '\n', styles: {} })
          }
          continue
        }

        const linkMark = (n.marks || []).find(m => m.type === 'link')
        const bold = (n.marks || []).some(m => m.type === 'bold')

        if (linkMark) {
          if (!currentLink || currentLink.href !== linkMark.attrs.href) {
            currentLink = { type: 'link', href: linkMark.attrs.href, content: [] }
            inlineContent.push(currentLink)
          }
          currentLink.content.push({ type: 'text', text: n.text, styles: bold ? { bold: true } : {} })
        } else {
          currentLink = null
          inlineContent.push({ type: 'text', text: n.text, styles: bold ? { bold: true } : {} })
        }
      }

      const props = { ...node.attrs }
      delete props.id

      const block = {
        id: node.attrs.id,
        type: node.type === 'blockContainer' ? (node.attrs.blockType || 'paragraph') : node.type,
        props,
        content: inlineContent.length ? inlineContent : undefined,
      }

      const group = (node.content || []).find(c => c.type === 'blockGroup')
      if (group) {
        block.children = group.content.map(nodeToBlock)
      }

      return block
    }

    function runToNode() {
      const blocks = JSON.parse(document.getElementById('blocks').value)
      const nodes = blocks.map(blockToNode)
      document.getElementById('nodes').value = JSON.stringify(nodes, null, 2)
    }

    function runToBlock() {
      const nodes = JSON.parse(document.getElementById('nodes').value)
      const blocks = nodes.map(nodeToBlock)
      document.getElementById('blocks').value = JSON.stringify(blocks, null, 2)
    }

    document.getElementById('toNode').onclick = runToNode
    document.getElementById('toBlock').onclick = runToBlock

    document.getElementById('blocks').value = JSON.stringify(INIT_BLOCKS, null, 2)
    runToNode()
  </script>
</body>
</html>
```

### 代码说明

`blockToNode` 里 `parts.forEach` 那段把文本里的 `\n` 拆成 `text + hardBreak + text`，这是在模拟 ProseMirror 的结构：换行在节点层面是一个独立节点，不是一个字符。

`nodeToBlock` 里 `currentLink` 是一个「打开着的链接容器」。遇到带 link mark 的文本就塞进去，遇到不带 link 的文本就把容器关掉（置 `null`）。这就是源码注释说的「大部分逻辑都在处理链接」。

`props` 里 `delete props.id` 是因为 id 在块模型里是顶层字段，不该出现在 props 里；而节点把它放在 `attrs` 里，与其他属性混在一起。

跑一次「块转节点」再「节点转块」，会看到 `bulletListItem` 变成了 `paragraph`，因为节点上没有块类型信息。真实实现里块类型是靠容器节点的 schema 类型区分的（不同块类型有不同的容器节点类型），不是靠 attr。示例这里简化了，这也是它最明显的失真处。

### 技术点总结

- 块比节点多一层「语义类型」，节点靠 schema 的节点类型表达。
- 链接在两边形态不同，转换要维护「当前链接容器」。
- 硬换行是节点，块模型只能折成字符，折了回不去。

## 项目难点与解决方案

### 核心难点

- **属性归属**：同一份 props 挂容器与内容，读的时候要按声明分流。
- **链接不对称**：mark 与 inline content 是两个模型，转换有状态。
- **硬换行折损**：`hardBreak` 没有对应块类型，折成字符后再转回去是文本。
- **结构畸变**：选区碎片可能从块组开始，外层容器不完整。
- **静默丢弃**：schema 未声明的 props 会被 `create` 忽略，不报错。
- **表格能力锁定**：`colwidth` 只支持长度 1，合并功能被卡在数据模型上。

### 解决方案

- `id` 兜底用同一个 `UniqueID.options.generateID`，保证格式统一。
- 内容四个分支穷尽，末尾用 `UnreachableCaseError` 让编译期兜底。
- 空 children 不拼块组，但节点对象照建，代码结构更直。
- props 宽写严读，写入不判归属，读取按 schema 声明取。
- 链接转换维护 `currentLink` 状态，链接内换行追加到链接最后一个子内容。
- 碎片遍历遇到「只含块组的容器」跳过但不终止，靠 `descendants` 的返回值语义。

### 广度

覆盖块模型、节点模型、属性分流、行内内容、表格内容、选区碎片六个层面，向上支撑命令与导出，向下依赖 schema 的 attrs 与 content 表达式。

### 深度

细节集中在几处：为什么 props 挂两处、`children.length > 0` 而非 `block.children` 判断、mark 到节点的状态机、`hardBreak` 在链接内的追加位置、`descendants` 返回 `false` 的真实语义（跳过子节点而非终止遍历）、`colwidth[0]` 的能力锁定。

### 复杂度

- **模型复杂度**：两套模型各有自己的类型系统与约束，映射不是同构。
- **状态复杂度**：行内内容转换是有状态的（当前链接容器）。
- **边界复杂度**：碎片、表格、换行三类输入都会打破「一一对应」的假设。

## 面试考点精讲

### 题目一：为什么块的 props 要同时挂在容器和内容节点上

**【标准答案】**
> 因为属性分两类归属，容器管布局、内容管样式，写入时无法预知归属就全挂上，读取时按 schema 声明各取各的，这是宽写严读。

① **属性天然分成两组**：`textAlignment`、背景色这类是容器级属性，决定块在页面里的位置与外观；`language`、行内样式这类是内容级属性，跟着内容节点走。同一个 `props` 对象里混着两组，写入路径没有可靠依据把它们分开。

② **写入侧不做判断**：`blockContainer.create({ id: id, ...block.props }, ...)` 把整份 props 展开到容器上，同时 `schema.nodes[type].create(block.props, nodes)` 又把同一份 props 给了内容节点。写入方因此完全不需要知道某个属性该归谁，新增属性时也不用改这段代码。

③ **读取侧严格按声明取**：反向的 `nodeToBlock` 从容器 attrs 里取布局类属性，从内容节点 attrs 里取样式类属性。schema 里在哪一层声明，就从哪一层读。这套约定的前提是 schema 声明必须完整，某个属性只在内容层声明却从容器读，读出来永远是 `undefined`，而且不报错。

④ **代价是 DOM 上出现重复属性**：一个块同时有 `textAlignment` 时，容器的 DOM 和内容的 DOM 都可能带 `data-text-alignment`。视觉上值相同看不出问题，但写 DOM 断言时会被重复命中，测试里查「有几个元素带这个属性」会得到意料之外的数字。这笔代价换来的是写入路径的简单，判断划算。

**【机制串联】**
业务侧传入 `PartialBlock` → `blockToNode` 先补 `id` → `blockOrInlineContentToContentNode` 用 `block.props` 建内容节点 → `blockContainer.create` 再用同一份 props 建容器 → 读取时 `nodeToBlock` 分别从容器 attrs 与内容 attrs 取值。

**【场景延伸】**
- 如果属性只有一个归属且永远不变。答：可以按归属拆成两个对象传入，写入侧精确、读取侧不用猜，但要改所有调用点的签名。
- 如果新增一个属性却只在一层声明。答：往返后该属性会静默消失，因为 `create` 忽略 schema 未声明的 attrs，不抛错也没有警告，必须靠测试覆盖。

**【追问】**
- 为什么不让 `blockToNode` 查 schema 决定属性挂哪层。答：查得到但要遍历两层 attrs 做交集，每次创建块多一轮比对，而且容器与内容的 schema 是两套定义，归属判断要维护映射表。
- 重复属性会带来什么实际问题。答：DOM 断言重复命中，还有当两层值不同步时（例如命令只改了一层的 attrs）读出来是旧值，排查时看不出哪层是对的。

**【易错】** 把它说成「为了兼容旧版本」或者「顺手写的冗余」。这是一个明确的写入简化策略，配套的读取规则是强制的，缺一半就会读出 `undefined`。

### 题目二：链接为什么是这一层最难转换的部分

**【标准答案】**
> 因为链接在 ProseMirror 里是 mark，在块模型里是节点，mark 可以叠加在文本上，节点必须包住内容，两种范式的转换是有状态的。

① **两套表达范式不同**：ProseMirror 的 mark 是附加在文本上的标记，一段文字可以同时带 `link` 和 `bold`，两个 mark 叠在同一些字符上互不干扰。块模型的 `InlineContent` 是节点，`link` 类型自己包含 `content` 数组，加粗是链接内部那个文本节点的 `styles`。

② **同一个结构的两种写法**：`<a><strong>点这里</strong></a>` 在 ProseMirror 里是一个 text 节点配 `link` 与 `bold` 两个 mark；在块模型里是一个 `link` 类型行内内容，它的 `content` 里放一个 `styles: { bold: true }` 的文本节点。转换必须把 mark 拆成嵌套的节点。

③ **反向转换必须维护状态**：`contentNodeToInlineContent` 里有个 `currentContent` 变量，遍历 `contentNode.content` 时，遇到带 link mark 的文本就开一个新的 `link` 容器，后续同 href 的文本继续塞进去，直到 mark 变化或节点结束。这是整个函数里唯一需要状态的逻辑，源码注释也写了大部分逻辑都是为了处理链接。

④ **代价是状态机容易写漏**：链接嵌套、链接里换行、连续两段不同 href 的链接紧邻，每种情况都要在状态切换时正确关闭上一个容器。写漏的表现不是崩溃，而是两个链接被合并成一个，或者一个链接被拆成两个，肉眼要仔细看才能发现。

**【机制串联】**
ProseMirror 文本节点带 `link` mark → 遍历时检测 mark 变化 → 变化则关闭当前 `link` 容器、新建一个 → 后续文本压入新容器 → 输出块模型的行内内容数组。

**【场景延伸】**
- 如果一个链接里混了两种样式，部分加粗。答：链接容器的 `content` 里放两个文本节点，各自带不同 `styles`，靠文本节点数量表达样式分段。
- 如果链接里嵌了硬换行。答：换行要追加到链接容器的最后一个子内容上，追加到顶层会把换行挪到链接外面，块文本就错了。

**【追问】**
- 为什么不能把 link 也当成 mark 存进块模型。答：块模型的行内内容只有节点一种形态，没有 mark 概念，加一个 mark 通道等于改造整个 `InlineContent` 类型体系。
- 连续两个 href 相同的链接会被合并吗。答：会，判定依据是 href 相同就继续用当前容器，视觉上两个相邻链接合并成一个，这是实现上的已知行为。

**【易错】** 以为链接在两边都是节点，只是字段名不同。关键差异是 mark 可叠加、节点不能叠加，正因为这一点，转换才需要状态机而不是纯字段映射。

### 题目三：blockToNode 里 children 为空时为什么还要创建 groupNode

**【标准答案】**
> 为了换取拼接表达式的形状统一：`groupNode` 无条件创建，只在 `children.length > 0` 时才放进容器，代码里不用在两处判空。

① **创建与使用分离**：`const groupNode = schema.nodes['blockGroup'].create({}, children)` 这行写在 `if (block.children)` 之外，即使 `children` 是空数组也会执行。但下一行 `children.length > 0 ? [contentNode, groupNode] : contentNode` 只在非空时才把 `groupNode` 拼进容器。

② **收益是消除分支**：如果改成延迟创建，拼接处要先判 `children.length`，创建处也要判一次，两处判断必须一致，后续改动容易只改一处。现在是一个三元表达式结束，读代码时不用在脑子里分支。

③ **成本可以忽略**：多创建一个空 `blockGroup` 节点对象，随即被丢弃，创建成本接近零，也会被 GC 回收。相比一次 `create` 调用的开销，用这点代价换结构清晰是划算的。

④ **边界要确认 schema 约束**：如果 `blockGroup` 在 schema 里声明了必填 attrs，空创建会抛错。当前 schema 的 `blockGroup` 没有必填 attrs，所以安全。这条约束是隐式的，改 schema 时必须回头看这里。

**【机制串联】**
`blockToNode` 先补 `id` → 递归 `block.children` 得到节点数组 → 无条件 `blockGroup.create({}, children)` → 三元判断 `children.length > 0` → 有子块时容器拿两个子节点，无子块时只拿 `contentNode`。

**【场景延伸】**
- 如果改成延迟创建。答：代码会多出一个 `groupNode` 可能为 `undefined` 的类型分支，拼接处要写 `children.length > 0 && groupNode ? ...`，多出两个判断点。
- 如果 schema 给 `blockGroup` 加了必填 attrs。答：空创建会直接抛错，必须改成有子块时才创建，此时结构清晰度的收益就没有了。

**【追问】**
- 空 `blockGroup` 会不会被序列化进 DOM。答：不会，它没被放进容器，只在局部变量里存在过，不进入节点树。
- 为什么不用 `block.children ? ... : ...` 判断而用 `children.length > 0`。答：`block.children` 可能是空数组，是真值，判它会把空数组当有子块，容器里就会多个空块组。

**【易错】** 说成「防止空指针」或者「必须创建才能通过 schema 校验」。真正的动机是让拼接表达式形状统一，属于可读性取舍，不是正确性要求。

### 题目四：fragmentToBlocks 里 return false 到底是跳过子节点还是终止遍历

**【标准答案】**
> 只跳过当前节点的子节点递归，兄弟节点继续访问，不是终止整棵树，所以多块选区不会漏块。

① **语义来自实现**：`descendants` 内部是 `if (f(child, pos) !== false && child.content.size) child.descendants(...)`，`false` 只让这一行短路，循环照常进入下一个 `child`。终止遍历需要另外的机制，这个 API 没有。

② **容易和 nodesBetween 混**：`nodesBetween` 的文档写的是 return false to stop，语义是停止整个遍历。两个 API 长得像、参数像，返回值含义相反，记混了就会得出「多块选区只能拿到第一个块」的错误结论。

③ **这里的用法对应两种结构**：`node.type.name === 'blockContainer'` 时先判断 `node.firstChild?.type.name === 'blockGroup'`。命中说明选区从块组内部开始，碎片第一层容器只有一个块组、没有内容节点，这个容器代表被选中子块的父块，本身没被选中，所以 `return true` 继续往下但不转块。否则 `nodeToBlock` 转成块，然后 `return false` 跳过子节点，因为子块已经被 `nodeToBlock` 一并收进去了。

④ **代价是两种返回值的语义靠注释传递**：代码里 `return true` 与 `return false` 都在用，含义完全依赖对 `descendants` 的记忆，注释写的是 don't descend into children，这是准确的。如果哪天有人按「终止遍历」的理解改动这里，会以为必须去掉 `return false` 才能拿全多块选区，实际会把子块重复收进结果。

**【机制串联】**
选区 `Fragment` 进入 `fragmentToBlocks` → `descendants` 深度优先按文档序访问 → 命中 `blockContainer` 且首子是 `blockGroup` 就返回 `true` 继续 → 否则 `nodeToBlock` 推入 `blocks` 并返回 `false` 跳过子节点 → 兄弟容器继续被访问。

**【场景延伸】**
- 如果要只遍历顶层块容器、不进任何子节点。答：在回调里对非 `blockContainer` 一律返回 `false`，靠 `blockContainer` 那一支自己控制深度，不要指望 `descendants` 提供层级限制。
- 如果选区从块组内部开始且需要保留父块。答：不能返回 `true`，要在命中时先把父容器补一个空内容转成块，再往下收子块，否则父块在结果里消失。

**【追问】**
- 部分选中一个块的子块时，父块会出现在结果里吗。答：不会，`firstChild` 是 `blockGroup` 的容器被跳过，只有子块进结果，这是已知的边界。
- 为什么 `nodeToBlock` 之后要返回 `false`。答：`nodeToBlock` 已经把容器和它的子块一起转完了，继续下探会把子块重复推入 `blocks`。

**【易错】** 把 `return false` 记成终止遍历。这是 `nodesBetween` 的语义，`descendants` 里它只管当前节点的子节点，两者混用会得出相反的结论。

## 验证与边界

可执行的验证路径：

- **id 兜底**：传入不带 id 的块，`blockToNode` 返回的容器 `attrs.id` 应有值，且格式与插件生成的一致。
- **空 children**：传入 `children: []` 的块，容器 `childCount` 应为 1（只有内容节点，没有块组）。
- **链接往返**：块含链接 → 节点 → 块，`href` 与内部文本应一致，`bold` 样式应保留。
- **硬换行折损**：块含 `\n` → 节点含 `hardBreak` → 块含 `\n`（字符），断言「转回去不是 hardBreak」。
- **未声明 props**：给块传一个 schema 没声明的属性，往返后应消失。
- **碎片转换**：选中两个块调 `fragmentToBlocks`，返回长度应为 2。

边界与失效条件：

- 本篇属性分流结论基于当前 schema 声明，新增属性要同时在容器与内容的 `attrs` 里声明，否则读取侧取不到。
- `colwidth` 只取第一个值，合并单元格不支持，这一点在表格块那一层已有同样的能力锁定。
- `hardBreak` 折成 `\n` 是不可逆的，往返后 `<br>` 变成文本换行，视觉上可能一致但结构不同。
- 选区碎片里「只含块组的容器」被跳过，意味着「部分选中一个块的子块」时，父块本身不会出现在结果里。
- `blockToNode` 不校验 `block.type` 是否存在于 schema，错误会在 `schema.nodes[type].create` 处抛 `Cannot read properties of undefined`。

## 参考文档

### 标准 API

| API | 用途 | 官方文档 |
|---|---|---|
| `Schema.node` / `create` | 按 schema 造节点 | [ProseMirror · model](https://prosemirror.net/docs/ref/#model.NodeType.create) |
| `Node.descendants` | 深度优先遍历与返回值语义 | [ProseMirror · model](https://prosemirror.net/docs/ref/#model.Node.descendants) |
| `Mark` | 行内标记与叠加 | [ProseMirror · model](https://prosemirror.net/docs/ref/#model.Mark) |
| `Fragment` | 选区内容片段 | [ProseMirror · model](https://prosemirror.net/docs/ref/#model.Fragment) |
| `Node.attrs` | 节点属性与 schema 声明 | [ProseMirror · model](https://prosemirror.net/docs/ref/#model.NodeSpec.attrs) |

### 第三方库

| 库 | 用途 | 官方文档 |
|---|---|---|
| `prosemirror-model` | 节点、schema、mark | [ProseMirror · model](https://prosemirror.net/docs/ref/#model) |
| `@tiptap/core` | schema 扩展与 attrs 定义 | [Tiptap · Schema](https://tiptap.dev/docs/editor/core-concepts/schema) |
| `prosemirror-tables` | 表格节点与 `colwidth` | [prosemirror-tables](https://github.com/ProseMirror/prosemirror-tables) |

### 验证工具链

| 工具 | 用途 | 官方文档 |
|---|---|---|
| ProseMirror 调试脚本 | 打印节点树与 attrs | [ProseMirror · Guide](https://prosemirror.net/docs/guide/) |
| Chrome DevTools · Console | 断言往返结果 | [Chrome DevTools](https://developer.chrome.com/docs/devtools/console) |

## 总结

双向映射的难点不在字段搬运，在三种不对称。

- **属性不对称**：写入宽、读取严，props 同时挂容器与内容，靠 schema 声明分流。
- **表达不对称**：链接在节点侧是 mark、在块侧是节点，转换要维护状态机。
- **结构不对称**：硬换行折成字符不可逆，选区碎片可能缺一层，表格能力被数据模型锁死。
- **id 兜底**：缺 id 时用插件同一个生成器补，保证全库格式统一。
- **空 children**：节点对象照建、拼接时判长度，代码结构优先于微优化。
- **静默丢弃**：schema 没声明的 props 会消失，调试时优先怀疑这里。

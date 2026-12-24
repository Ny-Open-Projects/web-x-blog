# 深入前端: 飞书文档-表格块的 schema 边界与行列手柄交互

## 纲要

- **问题背景**：文档表格不是 `<table>`，它是 schema、视图、交互三件事的交汇点
- **节点层级**：`table` → `tableRow` → `tableCell` / `tableHeader` → `tableParagraph`
- **四条硬约束**：`tableRow+`、单元格只放行内内容、`isolating`、`tableRole`
- **自定义 TableView**：为什么必须包一层 `blockContent`，列宽插件为什么要把 `View` 设成 `null`
- **列宽参数**：`cellMinWidth` 35 与 `defaultCellMinWidth` 120 的分工
- **键盘语义**：单元格里的 Enter 是换行，Backspace 在单元格开头不删表
- **行列手柄**：`TableHandlesPlugin` 的状态机、单元格命中、拖拽边界夹紧
- **能力边界取证**：合并单元格与单元格内嵌块，在本仓库里到底有没有做
- **API 速览 / Demo / 项目难点 / 面试考点 / 参考文档 / 总结**

---

文档表格是最容易被低估的模块。它看着就是一张 HTML 表格，实际要在四层约束里同时成立：ProseMirror 要求行列结构合法（每行单元格数一致、单元格不能为空节点），视图层要求列宽可拖拽且不破坏文档结构，交互层要求 Tab 能跨单元格跳、Enter 能换行、Backspace 不能把整张表删掉，协同层要求这些操作都能表达成事务。

`doc-editor` 的表格没有从零写，而是把 `prosemirror-tables` 的能力接进来，再用一层自定义 schema 把它约束到自己的块体系里。这一篇讲的就是这层约束怎么下、手柄怎么算，以及哪些能力其实并没有做。

## 问题背景

先说清楚为什么要自己约束单元格的内容类型。

如果按原生 HTML 的 `<table>` 解析，`<td>` 里的内容几乎是任意的：文本、`<p>`、`<img>`、甚至嵌套 `<table>`。ProseMirror 的 schema 不允许这种自由，它要求每个节点的 content 表达式精确匹配。于是有三个绕不开的选择：

- **单元格放 `block+`**：能力最强，图片、代码块、列表都能进单元格。代价是行高不可控，单元格里嵌表格会让位置计算爆炸，光标跨单元格移动的语义也要重新定义。
- **单元格放 `paragraph+`**：和原生 HTML 接近，但每个单元格里是多个块，Tab 键的落点要区分「单元格内换行」和「跳到下一个单元格」。
- **单元格放单一的行内容器**：最简单，单元格里就是一个可编辑的行内容器，Enter 只能产生软换行。

第三种是 `doc-editor` 的选择，也是飞书这类产品在早期版本的常见做法。它用 `tableContent` 这个 group 圈住单元格里允许的节点，实际上只放了一个 `tableParagraph`。

```mermaid
flowchart TD
    T["table (group: blockContent)"] --> R1["tableRow"]
    T --> R2["tableRow"]
    R1 --> C1["tableCell"]
    R1 --> C2["tableHeader"]
    C1 --> P1["tableParagraph (content: inline*)"]
    C2 --> P2["tableParagraph"]
    P1 --> I1["text / hardBreak"]
```

这张图的约束是刚性的：`table` 的 content 是 `tableRow+`，`tableRow` 的 content 是单元格，单元格的 content 被 `extend` 改成了 `tableContent`，而 `tableContent` 组里只有 `tableParagraph`。想往单元格里放图片，schema 这一关就过不去。

## 节点定义

```typescript
// packages/core/src/blocks/TableBlockContent/TableBlockContent.ts
export const TableBlockContent = createStronglyTypedTiptapNode({
    name: 'table',
    content: 'tableRow+',
    group: 'blockContent',
    tableRole: 'table',
    isolating: true,
    // ...
})
```

四个字段各有一层含义：

| 字段 | 值 | 作用 |
|---|---|---|
| `content` | `tableRow+` | 表格只能装行，且至少一行 |
| `group` | `blockContent` | 表格是块的「内容」，外层还要套 `blockContainer` |
| `tableRole` | `table` | 给 `prosemirror-tables` 识别节点角色用 |
| `isolating` | `true` | 阻止结构操作跨越表格边界 |

`tableRole` 这一项不是 Tiptap 的标准字段，而是通过 `TableExtension` 的 `extendNodeSchema` 注入进去的：

```typescript
// packages/core/src/blocks/TableBlockContent/TableExtension.ts
extendNodeSchema(extension) {
    const context = {
        name: extension.name,
        options: extension.options,
        storage: extension.storage,
    }
    return {
        tableRole: callOrReturn(getExtensionField(extension, 'tableRole', context)),
    }
}
```

`callOrReturn` 处理的是「字段值可能是函数」的情况。`prosemirror-tables` 判断一个节点是不是表格、行、单元格，读的都是 `node.type.spec.tableRole`，它不认识 Tiptap 的扩展体系。`extendNodeSchema` 就是在 Tiptap 生成 ProseMirror spec 的最后一步，把这个自定义字段塞进 `spec` 里，两边才接得上。

`isolating: true` 的效果值得单独说。当光标在表格后面按退格，或者把表格前后的两个段落合并时，默认行为会让结构操作穿过表格边界，结果是表格被误删或者被并进段落。加了 `isolating` 之后，ProseMirror 把这些操作的边界判定停在表格边缘。

单元格侧的类型替换是这样接的：

```typescript
export const Table = createBlockSpecFromStronglyTypedTiptapNode(TableBlockContent, tablePropSchema, [
    TableExtension,
    TableParagraph,
    TableHeader.extend({ content: 'tableContent' }),
    TableCell.extend({ content: 'tableContent' }),
    TableRow,
])
```

`TableHeader.extend({ content: 'tableContent' })` 把 `@tiptap/extension-table-header` 的默认 content 换成了项目自己的 group。这一步是整张图能闭合的关键：`TableCell` 和 `TableHeader` 都来自官方包，它们的默认 content 是 `block+`，不换掉的话单元格里就能塞任意块，`tableParagraph` 也就失去意义了。

`TableParagraph` 这个节点本身很薄，但它的 `parseHTML` 有个优先级技巧：

```typescript
const TableParagraph = Node.create({
    name: 'tableParagraph',
    group: 'tableContent',
    content: 'inline*',
    parseHTML() {
        return [
            {
                preserveWhitespace: 'full',
                priority: 210,
                context: 'tableContent',
                tag: 'p',
                getAttrs: () => ({}),
            },
            {
                tag: 'p',
                getAttrs: element => {
                    if (typeof element === 'string' || !element.textContent) {
                        return false
                    }
                    const parent = element.parentElement
                    if (parent === null) {
                        return false
                    }
                    return parent.tagName === 'TD' ? {} : false
                },
            },
        ]
    },
    // ...
})
```

第一条规则用 `context: 'tableContent'` 限定只在单元格上下文里生效，`priority: 210` 比普通段落的规则高，所以 `<td><p>文字</p></td>` 会解析成 `tableParagraph` 而不是 `paragraph`。`preserveWhitespace: 'full'` 保住单元格里的连续空格，否则粘贴进来的对齐文本会被压成一个空格。

第二条规则是兜底：不带 `tableContent` 上下文时（比如从剪贴板直接解析一段孤立 HTML），只要 `<p>` 的父节点是 `TD` 也认。两条规则覆盖了「从自己的文档复制」和「从网页复制」两种情况。

## 自定义 TableView

表格的视图部分没有用默认渲染，而是继承了 `prosemirror-tables` 的 `TableView` 再包一层：

```typescript
addNodeView() {
    return ({ node, HTMLAttributes }) => {
        class DocTableView extends TableView {
            constructor(
                public node: PMNode,
                public cellMinWidth: number,
                public blockContentHTMLAttributes: Record<string, string>
            ) {
                super(node, cellMinWidth)

                const blockContent = document.createElement('div')
                blockContent.className = mergeCSSClasses('bn-block-content', blockContentHTMLAttributes.class)
                blockContent.setAttribute('data-content-type', 'table')

                const tableWrapper = this.dom
                const tableWrapperInner = document.createElement('div')
                tableWrapperInner.className = 'tableWrapper-inner'
                tableWrapperInner.appendChild(tableWrapper.firstChild!)
                tableWrapper.appendChild(tableWrapperInner)

                blockContent.appendChild(tableWrapper)
                const floatingContainer = document.createElement('div')
                floatingContainer.className = 'table-widgets-container'
                floatingContainer.style.position = 'relative'
                tableWrapper.appendChild(floatingContainer)

                this.dom = blockContent
            }

            ignoreMutation(record: MutationRecord): boolean {
                return !(record.target as HTMLElement).closest('.tableWrapper-inner') || super.ignoreMutation(record)
            }
        }

        return new DocTableView(node, EMPTY_CELL_WIDTH, {
            ...(this.options.domAttributes?.blockContent || {}),
            ...HTMLAttributes,
        })
    }
}
```

源码注释把原因写得很直白：列宽插件默认会挂自己的 node view，那个 node view 直接返回 `TableView` 的 DOM，`renderHTML` 里的 `blockContent` 外壳就丢了，表格的 DOM 结构和其他块不一致。

具体做了三件事：

- **补外壳**。新建一个 `div.bn-block-content`，把 `TableView` 原来的 `dom` 塞进去，再把 `this.dom` 指向新外壳。这样表格块的内容层和段落块一样，都是 `blockContent`。
- **隔离内部 DOM**。原来 `TableView` 的 DOM 是个 `div.tableWrapper`，里面的结构由插件维护。这里再套一层 `.tableWrapper-inner`，把「插件自己改的 DOM」和「外层样式容器」分开。
- **留出浮层容器**。`.table-widgets-container` 是给行列手柄（插入行列的按钮）预留的定位容器，`position: relative` 让里面的绝对定位元素以它为参照。

`ignoreMutation` 的重写是为了让 ProseMirror 的 DOM 观察器不把插件对表格内部的重排当成文档变更。ProseMirror 规定 `ignoreMutation` 返回 `true` 表示该变更可安全忽略。判断条件是 `closest('.tableWrapper-inner')`：变更发生在内部容器里时，`!closest(...)` 为 `false`，交给父类按 ProseMirror 的规则判断；发生在外壳（`blockContent`、浮层容器）上时直接返回 `true`，被忽略而不是上报。如果照搬默认实现，列宽拖拽产生的 `style` 变更会被识别成文档修改，进而触发一次无意义的事务。

## 列宽参数与插件注册

```typescript
export const RESIZE_MIN_WIDTH = 35
export const EMPTY_CELL_WIDTH = 120
export const EMPTY_CELL_HEIGHT = 31

export const TableExtension = Extension.create({
    name: 'docTableExtension',
    addProseMirrorPlugins: () => {
        return [
            columnResizing({
                cellMinWidth: RESIZE_MIN_WIDTH,
                defaultCellMinWidth: EMPTY_CELL_WIDTH,
                View: null,
            }),
            tableEditing(),
        ]
    },
    // ...
})
```

三个常量的分工很容易混：

| 常量 | 值 | 用在哪 |
|---|---|---|
| `RESIZE_MIN_WIDTH` | 35 | 拖拽的硬下限，`cellMinWidth` |
| `EMPTY_CELL_WIDTH` | 120 | 空表或新插入列的默认宽度，`defaultCellMinWidth` |
| `EMPTY_CELL_HEIGHT` | 31 | 空单元格高度，用于手柄与浮层定位 |

`View: null` 是最容易被忽略的一项。`columnResizing` 默认会创建自己的 `TableView` 实例，一旦传进来就等于把 node view 交给了插件。这里显式传 `null`，是为了让前面自定义的 `DocTableView` 生效。注释里写的是 `We set this to null as we implement our own node view in the table block content.`，两者是互斥关系，忘了改这一项，前面那一大段 node view 代码就是死代码。

`tableEditing()` 负责的是结构编辑：Tab 跨单元格、光标在单元格边界的特殊处理、粘贴表格时的行列补全。它和 `columnResizing` 是两件事，前者管结构，后者管尺寸。

## 键盘语义

单元格里的键位必须单独处理，否则用户按 Enter 会得到一个新块而不是换行。

```typescript
addKeyboardShortcuts() {
    return {
        Enter: () => {
            if (this.editor.state.selection.empty && this.editor.state.selection.$head.parent.type.name === 'tableParagraph') {
                this.editor.commands.setHardBreak()
                return true
            }
            return false
        },
        Backspace: () => {
            const selection = this.editor.state.selection
            const selectionIsEmpty = selection.empty
            const selectionIsAtStartOfNode = selection.$head.parentOffset === 0
            const selectionIsInTableParagraphNode = selection.$head.node().type.name === 'tableParagraph'

            return selectionIsEmpty && selectionIsAtStartOfNode && selectionIsInTableParagraphNode
        },
    }
}
```

两个处理器的返回值语义不同，这点要看懂。

`Enter` 返回 `true` 表示「这个键我处理了，别再往下传」。条件是光标在可选区内、且父节点是 `tableParagraph`，此时插入 `hardBreak`。注意这里的 `setHardBreak` 不是插入换行符文本，而是插入一个 `hardBreak` 节点，它在 schema 里属于行内节点，渲染成 `<br>`。

`Backspace` 更微妙。它返回的是一个**布尔表达式**，只有三个条件同时成立才返回 `true`：选区为空、光标在单元格开头、父节点是 `tableParagraph`。返回 `true` 的效果是「吞掉这次退格」，什么都不做。也就是说，光标停在单元格内容最前面按退格，编辑器不会有任何反应，而不是把整张表删掉。这种「处理了但什么也不做」的写法，在编辑器里是常用的防误删手法。

三条件里的 `$head.parentOffset === 0` 不能省。如果只看「选区为空 + 在单元格里」，用户在单元格中间按退格也会被吞，正常的删字就失效了。

## 行列手柄

行列手柄（`TableHandlesPlugin`）是这套表格里最重的部分，675 行，核心是一个挂在 ProseMirror 上的 `PluginView`。

它的状态形状定义得很具体：

```typescript
export type TableHandlesState<I extends InlineContentSchema, S extends StyleSchema> = {
    show: boolean
    showAddOrRemoveRowsButton: boolean
    showAddOrRemoveColumnsButton: boolean
    referencePosCell: DOMRect | undefined
    referencePosTable: DOMRect
    block: BlockFromConfigNoChildren<DefaultBlockSchema['table'], I, S>
    colIndex: number | undefined
    rowIndex: number | undefined
    draggingState:
        | {
              draggedCellOrientation: 'row' | 'col'
              originalIndex: number
              mousePos: number
          }
        | undefined
    widgetContainer: HTMLElement | undefined
}
```

字段分三组：

- **显隐**：`show` 控制手柄是否出现，`showAddOrRemoveRowsButton` / `showAddOrRemoveColumnsButton` 控制插入按钮是否出现。
- **定位**：`referencePosCell` 是当前单元格的矩形，`referencePosTable` 是整张表的矩形，手柄浮层按这两个矩形绝对定位。
- **拖拽**：`draggingState` 一旦有值，说明正在拖行或拖列，`originalIndex` 记住起点，`mousePos` 记录鼠标位置，用于算插入位置和装饰。

命中单元格靠的是 DOM 遍历，而不是位置计算：

```typescript
function domCellAround(target: Element) {
    let currentTarget: Element | undefined = target
    while (
        currentTarget &&
        currentTarget.nodeName !== 'TD' &&
        currentTarget.nodeName !== 'TH' &&
        !currentTarget.classList.contains('tableWrapper')
    ) {
        if (currentTarget.classList.contains('ProseMirror')) {
            return undefined
        }
        const parent: ParentNode | null = currentTarget.parentNode
        if (!parent || !(parent instanceof Element)) {
            return undefined
        }
        currentTarget = parent
    }

    return currentTarget.nodeName === 'TD' || currentTarget.nodeName === 'TH'
        ? { type: 'cell', domNode: currentTarget, tbodyNode: currentTarget.closest('tbody') }
        : { type: 'wrapper', domNode: currentTarget, tbodyNode: currentTarget.querySelector('tbody') }
}
```

从事件目标往上爬，遇到 `TD` / `TH` 就是单元格，遇到 `.tableWrapper` 就是表格外框，爬到 `.ProseMirror` 还没命中就放弃。返回两种类型是有意义的：`cell` 表示鼠标在某格上，要显示行手柄和列手柄；`wrapper` 表示鼠标在表格边缘，要显示「加一行」「加一列」的扩展按钮。

行列索引也用 DOM 结构算：

```typescript
const colIndex = getChildIndex(target.domNode)
const rowIndex = getChildIndex(target.domNode.parentElement!)
```

`getChildIndex` 是 `indexOf(childNodes, node)`。这里依赖一个前提：渲染出的 `tbody > tr > td` 和文档里的 `table > tableRow > tableCell` 一一对应。`prosemirror-tables` 保证了这一点，所以可以信任 DOM 索引等于文档索引。这段代码注释里也承认这是「依赖 schema 假设」的写法。

拖拽时的边界夹紧值得抄一遍：

```typescript
const boundedMouseCoords = {
    left: Math.min(Math.max(event.clientX, this.state.referencePosTable.left + 1), this.state.referencePosTable.right - 1),
    top: Math.min(Math.max(event.clientY, this.state.referencePosTable.top + 1), this.state.referencePosTable.bottom - 1),
}

const tableCellElements = this.pmView.root
    .elementsFromPoint(boundedMouseCoords.left, boundedMouseCoords.top)
    .filter(element => element.tagName === 'TD' || element.tagName === 'TH')
```

两个 `±1` 是必需的。鼠标正好压在手柄浮层边缘或者表格边框上时，`elementsFromPoint` 返回的第一个元素可能是手柄本身而不是单元格，把坐标向内收 1px 就能稳定命中单元格。注释里写的是 `shrunk by 1px on each side to ensure that the bounded coordinates are always inside a table cell.`。

`elementsFromPoint` 而不是 `document.elementFromPoint`，是为了穿透浮层。手柄是绝对定位的 `div`，它盖在单元格上方，用 `elementsFromPoint` 拿到整条堆叠链再过滤，就能越过手柄找到底下的 `TD`。

### 手柄状态机的三个鼠标态

视图里维护了一个 `mouseState`：`up` / `down` / `selecting`。

- 按下变成 `down`，抬起变回 `up`。
- 在 `down` 状态下移动到单元格上，说明用户在拖选文字而不是要拖行列，立刻切成 `selecting` 并把手柄藏起来。源码注释：`hide draghandles when selecting text as they could be in the way of the user`。
- `selecting` 状态下不再响应 `mousemove`，直到鼠标抬起。

这一个小状态机解决了手柄最常见的体验问题：手柄浮在单元格右上方，用户从单元格内往外拖选文字时会先划过手柄，如果不藏起来，拖选会被打断。

## 能力边界取证

写文档表格的文章最容易犯的错，是把「prosemirror-tables 支持」当成「这个项目支持」。所以下面这几条都实地查过。

**合并单元格：没有接线。**

在 `packages/core/src` 与 `packages/react/src` 里搜 `mergeCells`、`splitCell`、`addRow`、`addColumn`，命中数为 0。`prosemirror-tables` 确实导出了这些命令函数，但项目里既没有把它们注册进 Tiptap 的命令链，也没有对应的工具栏按钮。也就是说：底层库有能力，产品里没有入口，用户点不到。这是一个明确的功能缺口，不是「隐藏功能」。

**单元格内嵌块：schema 不允许。**

`TableCell.extend({ content: 'tableContent' })` 加 `TableParagraph` 的 `inline*`，决定了单元格里只能有行内内容。图片块、代码块、列表块都进不去。想支持，必须把 `tableContent` 组扩展成 `block+`，连带要重做 Enter 语义、Tab 落点、行高计算，不是加个节点就完事。

**表格嵌套：schema 不允许。**

`table` 的 content 是 `tableRow+`，`tableRow` 的子节点被限定为单元格，单元格的内容层又只认 `tableContent`。整条链上没有任何位置能放第二个 `table`。这不是配置遗漏，是刻意限制：嵌套表格会让列宽、手柄定位、选区跨表全部失效。

**行内段落优先级：有兜底。**

`TableParagraph` 的 `priority: 210` 高于默认段落规则，所以粘贴外部 HTML 时单元格里的 `<p>` 会正确落到 `tableParagraph`。如果没有这条，粘贴进来的段落会变成 `paragraph`，而 `paragraph` 不属于 `tableContent` 组，整段内容会被 schema 丢弃。

## API 速览

### columnResizing

- 所属库：`prosemirror-tables`
- 签名：`columnResizing(config?: { cellMinWidth?, defaultCellMinWidth?, View?, handleWidth?, lastColumnResizable? }) => Plugin`
- 关键项：`View` 传 `null` 表示不用插件内置的 node view

```typescript
import { columnResizing } from 'prosemirror-tables'

const plugin = columnResizing({
    cellMinWidth: 35,
    defaultCellMinWidth: 120,
    View: null,
})
```

### tableEditing

- 所属库：`prosemirror-tables`
- 签名：`tableEditing(): Plugin`
- 作用：Tab 跨格、结构编辑、粘贴补全

```typescript
import { tableEditing } from 'prosemirror-tables'

const plugins = [columnResizing({ View: null }), tableEditing()]
```

### extendNodeSchema

- 所属库：`@tiptap/core`（`Extension` 配置项）
- 签名：`extendNodeSchema(extension) => Record<string, any>`
- 作用：把非标准字段注入到 ProseMirror 的 `NodeSpec`

```typescript
extendNodeSchema(extension) {
    return {
        tableRole: callOrReturn(getExtensionField(extension, 'tableRole', { name: extension.name })),
    }
}
```

### TableView

- 所属库：`prosemirror-tables`
- 构造：`new TableView(node, defaultCellMinWidth)`
- 可用属性：`dom`（可替换为自定义外壳）、`table`、`colgroup`

```typescript
class DocTableView extends TableView {
    constructor(node, cellMinWidth) {
        super(node, cellMinWidth)
        const outer = document.createElement('div')
        outer.appendChild(this.dom)
        this.dom = outer
    }
}
```

### 节点命中相关

`elementsFromPoint(x, y)` 返回堆叠链上的所有元素，靠它穿透手柄浮层定位单元格。`closest(selector)` 用于从事件目标往上找单元格或表格外壳。

```typescript
const stack = view.root.elementsFromPoint(x, y)
const cell = stack.find(el => el.tagName === 'TD' || el.tagName === 'TH')
```

## Demo 简单示例

下面的示例复刻三件事：单元格 DOM 结构与行列索引的对应关系、列宽拖拽的最小实现、以及 `±1` 夹紧为什么必要。

### 运行说明

保存为 `table-handles-demo.html`，用浏览器打开。鼠标移到任意单元格上，右上角会出现行列手柄；点住列边缘的竖线左右拖动可以改列宽；把鼠标精确移到表格最右边一格的外边缘，可以看到夹紧逻辑把命中结果修正回单元格，控制台会打印 `elementsFromPoint` 的第一个元素与修正后的单元格。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>表格行列手柄演示</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; max-width: 820px; }
    .tableWrapper { position: relative; display: inline-block; }
    table { border-collapse: collapse; table-layout: fixed; }
    td, th { border: 1px solid #d9d9d9; padding: 6px 8px; min-width: 35px; height: 31px; }
    th { background: #fafafa; font-weight: 600; }
    .handle { position: absolute; background: #3b82f6; opacity: 0; transition: opacity .12s; }
    .handle.row { width: 4px; height: 31px; cursor: grab; }
    .handle.col { width: 100%; height: 4px; cursor: grab; }
    .handle.show { opacity: .85; }
    .frame { position: absolute; pointer-events: none; border: 2px solid #3b82f6; border-radius: 3px; }
    pre { background: #fafafa; padding: 10px; }
  </style>
</head>
<body>
  <h2>拖动右侧竖线修改列宽</h2>
  <div class="tableWrapper" id="wrapper">
    <table id="table">
      <tbody>
        <tr><th>模块</th><th>职责</th><th>约束</th></tr>
        <tr><td>table</td><td>行集合</td><td>tableRow+</td></tr>
        <tr><td>tableRow</td><td>单元格集合</td><td>tableCell / tableHeader</td></tr>
        <tr><td>tableCell</td><td>行内容器</td><td>tableContent</td></tr>
      </tbody>
    </table>
    <div class="handle row" id="rowHandle"></div>
    <div class="handle col" id="colHandle"></div>
    <div class="frame" id="frame"></div>
  </div>

  <h2>命中日志</h2>
  <pre id="log">把鼠标移到表格上</pre>

  <script>
    const MIN_WIDTH = 35
    const wrapper = document.getElementById('wrapper')
    const table = document.getElementById('table')
    const rowHandle = document.getElementById('rowHandle')
    const colHandle = document.getElementById('colHandle')
    const frame = document.getElementById('frame')
    const logEl = document.getElementById('log')

    const tableRect = () => table.getBoundingClientRect()

    // 与源码一致：左边界 +1、右边界 -1，保证坐标落在单元格内部
    function bounded(x, y) {
      const r = tableRect()
      return {
        x: Math.min(Math.max(x, r.left + 1), r.right - 1),
        y: Math.min(Math.max(y, r.top + 1), r.bottom - 1),
      }
    }

    function cellAt(x, y) {
      const b = bounded(x, y)
      const stack = document.elementsFromPoint(b.x, b.y)
      const raw = stack[0] && stack[0].tagName
      const cell = stack.find(el => el.tagName === 'TD' || el.tagName === 'TH')
      if (!cell) return null
      const rowIndex = Array.prototype.indexOf.call(cell.parentElement.parentElement.children, cell.parentElement)
      const colIndex = Array.prototype.indexOf.call(cell.parentElement.children, cell)
      return { cell, rowIndex, colIndex, raw }
    }

    function childIndex(node) {
      return Array.prototype.indexOf.call(node.parentElement.childNodes, node)
    }

    function placeHandles(info) {
      const r = tableRect()
      const cellRect = info.cell.getBoundingClientRect()
      rowHandle.classList.add('show')
      rowHandle.style.left = (r.right + 2) + 'px'
      rowHandle.style.top = (cellRect.top - r.top) + 'px'

      colHandle.classList.add('show')
      colHandle.style.left = '0px'
      colHandle.style.top = (cellRect.bottom - r.top + 2) + 'px'
      colHandle.style.width = r.width + 'px'

      frame.style.left = (cellRect.left - r.left) + 'px'
      frame.style.top = (cellRect.top - r.top) + 'px'
      frame.style.width = cellRect.width + 'px'
      frame.style.height = cellRect.height + 'px'
    }

    function hideHandles() {
      rowHandle.classList.remove('show')
      colHandle.classList.remove('show')
      frame.style.width = '0px'
    }

    wrapper.addEventListener('mousemove', event => {
      const info = cellAt(event.clientX, event.clientY)
      if (!info) { hideHandles(); return }
      placeHandles(info)
      logEl.textContent =
        'elementsFromPoint 第一个元素: ' + info.raw +
        '\n命中单元格: (' + info.rowIndex + ', ' + info.colIndex + ')' +
        '\nDOM 子节点索引: ' + childIndex(info.cell)
    })

    wrapper.addEventListener('mouseleave', hideHandles)

    // 列宽拖拽：只改单元格的 width 样式，不动文档结构
    let dragging = null
    wrapper.addEventListener('mousedown', event => {
      const info = cellAt(event.clientX, event.clientY)
      if (!info) return
      const rect = info.cell.getBoundingClientRect()
      if (Math.abs(event.clientX - rect.right) > 5) return
      dragging = { cell: info.cell, startX: event.clientX, startWidth: rect.width }
      event.preventDefault()
    })

    window.addEventListener('mousemove', event => {
      if (!dragging) return
      const next = Math.max(MIN_WIDTH, dragging.startWidth + event.clientX - dragging.startX)
      // 同一列的所有单元格一起改宽
      const index = Array.prototype.indexOf.call(dragging.cell.parentElement.children, dragging.cell)
      for (const row of table.rows) {
        row.children[index].style.width = next + 'px'
      }
    })

    window.addEventListener('mouseup', () => { dragging = null })
  </script>
</body>
</html>
```

### 代码说明

- `bounded` 复刻了 `referencePosTable.left + 1` 与 `right - 1` 的夹紧逻辑。把鼠标压到表格最右边缘，`elementsFromPoint` 的第一个元素是手柄或边框，日志里 `raw` 会是 `DIV`，但过滤后的 `cell` 仍然是 `TD`，这就是 `±1` 的价值。
- `childIndex` 与 `getChildIndex` 同构：行列索引来自 DOM 兄弟节点顺序，前提是渲染结构与文档结构一一对应。
- 拖拽只改 `style.width`，不触发任何文档变更。真实实现里列宽最终会写进 `columnResizing` 的插件状态，走 `setNodeMarkup` 落到单元格的 `colwidth` 属性上，但拖动过程不能每帧派发事务，否则文档历史会被拖拽污染。

### 技术点总结

- 单元格的 content 类型决定了能力上限，`tableContent` 是一个只放行内段落的窄口
- 自定义 node view 必须继承 `TableView`，否则 `blockContent` 外壳丢失
- `View: null` 与自定义 node view 是配套的，缺一不可
- 手柄命中靠 DOM 遍历，拖拽定位靠 `getBoundingClientRect`，两者都不碰文档位置
- 边界夹紧的 `±1` 解决的是浮层遮挡下的命中偏移

## 项目难点与解决方案

### 核心难点

- **schema 与 DOM 双层约束**：行列一致性既要 schema 保证，也要渲染结构配合。
- **node view 冲突**：列宽插件默认接管渲染，和自定义外壳直接打架。
- **键盘语义分裂**：同一个 Enter，在段落里拆块、在单元格里换行。
- **误删防护**：光标在单元格开头退格，不能把表格删掉。
- **手柄遮挡**：手柄浮在单元格边缘，会打断文字拖选。
- **能力被误判**：底层库支持合并，产品里没有入口，写文章时最容易说错。

### 解决方案

- 用 `TableCell.extend({ content: 'tableContent' })` 把单元格内容收窄到单一容器。
- 继承 `TableView` 包一层 `blockContent`，并把 `columnResizing` 的 `View` 设为 `null`。
- 在 `TableExtension` 里单独接管 `Enter` 与 `Backspace`，前者插 `hardBreak`，后者在单元格开头直接吞掉。
- 用 `mouseState` 的 `down` → `selecting` 切换，在检测到拖选意图时隐藏手柄。
- 写能力边界时逐条 grep 取证，区分「库支持」与「项目接线」。

### 广度

覆盖节点 schema、视图渲染、插件注册、键盘语义、手柄交互、边界取证六个层面。表格是块体系里唯一有子结构的块，这条链路上的每一环都和其他块不同。

### 深度

几个容易略过的点：`tableRole` 为什么要靠 `extendNodeSchema` 注入、`ignoreMutation` 的判断为什么必须限定在内部容器、`priority: 210` 如何影响粘贴解析、`elementsFromPoint` 与 `elementFromPoint` 在浮层下的差别。

### 复杂度

- **结构复杂度**：四层节点（table / row / cell / paragraph），每层都有独立的 content 约束。
- **交互复杂度**：手柄 675 行，状态字段 10 个，鼠标态 3 个，是全项目最重的插件之一。
- **位置复杂度**：手柄定位完全依赖 `getBoundingClientRect`，滚动、缩放、窗口大小变化都要重算，没有缓存。

## 面试考点精讲

### 题目一：单元格的 content 为什么不用 `block+`，用 `inline*` 的代价是什么

**【标准答案】**

> 用 `inline*` 换来行高可控与位置计算简单，代价是单元格里放不了任何块级内容，这是能力天花板，不是配置项。

① **结构事实**：`tableCell` 的 content 被收窄成 `tableContent`，而 `tableContent` 组里只有 `tableParagraph`，它是 `inline*`，所以单元格内容层只能有文本和行内节点。
② **换来的东西**：光标在单元格内移动、Tab 跨格落点、行高与列宽计算全是 O(1)，不需要处理「单元格内还有一棵块树」这一整类分支。
③ **付出的能力**：单元格里放不了图片、代码块、列表、嵌套表格，也不能有块 id，块级命令按 group 匹配时会自然筛掉它。
④ **升级成本**：改成 `block+` 要连带重做 Enter 语义、Tab 落点、粘贴补全与高度计算，属于结构性改造，不是改一行 content。

**【机制串联】**

`table` → `tableRow+` → `tableCell`（`content: 'tableContent'`）→ `tableParagraph`（`inline*`）。块级命令按 `group: 'blockContent'` 匹配，`tableParagraph` 不属于该组，因此单元格内永远进不了块级逻辑。

**【场景延伸】**

- 如果产品要求单元格放图片，最小改动是把 `tableContent` 扩成 `(tableParagraph | image)+`，同时 Enter 语义、Tab 落点与粘贴补全要跟着改。
- 如果只是要单元格内换行，不需要 `block+`，在 Enter 里插入 `hardBreak` 就够，成本几乎为零。

**【追问】**

- 为什么不直接复用普通 `paragraph`？答：普通 `paragraph` 属于 `blockContent` 组，会被侧边菜单、块级退格、块 id 当成独立块处理，单元格里不需要也不应该出现这些行为。
- 两个节点都叫 paragraph，怎么保证互不干扰？答：靠 group 隔离，`tableParagraph` 的 group 是 `tableContent`，按组匹配的命令不会命中它。

**【易错】** 张口就说「为了性能」，却讲不出省掉了哪一类计算。准确说法是省掉了「单元格内还要处理块树」这整条分支。

### 题目二：列宽插件为什么必须把 `View` 设成 `null`，不设会怎样

**【标准答案】**

> 因为 node view 的优先级高于 `renderHTML`，插件自带的 `TableView` 一旦生效，自定义的 `blockContent` 外壳就完全不会出现。

① **优先级事实**：node view 直接决定节点渲染出的 DOM，只要插件挂了视图，`renderHTML` 根本不执行，外壳无从生效。
② **冲突点**：项目把 `TableView` 继承后包了一层 `blockContent`，与插件默认视图争同一个节点的渲染权，只能二选一。
③ **`View: null` 的真实含义**：只关掉插件自带的视图，列宽交互仍然保留，因为拖拽手柄的逻辑与视图是两套，走的还是插件的 handle 计算。
④ **代价**：需要自己保证 `colgroup` 与列宽结构和插件预期一致，否则拖拽列宽时算出来的宽度会偏。

**【机制串联】**

插件注册 → 读取 `columnResizing.View` → 非 `null` 则接管该节点的 node view → 自定义 `TableView` 被绕过 → 表格 DOM 缺 `blockContent` 层 → 样式与 `data-content-type` 约定全部失效。

**【场景延伸】**

- 如果既想用插件默认视图又要外壳，只能 fork 插件或在它的视图外包一层 wrapper，不改源码没有干净方案。
- 如果只是要列宽拖拽，也可以完全不用插件，按单元格 `offsetX` 自己算，代价是要额外处理最小宽度、表格整体宽度与响应式缩放。

**【追问】**

- 为什么不能用 CSS 在编辑器容器上包一层外壳？答：node view 返回的是单个节点的 DOM，容器级 wrapper 加不到某一个表格节点上。
- `ignoreMutation` 为什么必须限定在内部容器？答：不限定的话，列宽拖拽引起的结构变更会被判为外部改动，导致重渲染或输入被丢弃。

**【易错】** 把 `View: null` 说成「关闭列宽功能」。它只关了自带视图，交互能力还在，这是本题唯一的扣分点。

### 题目三：光标在单元格开头按退格，为什么返回 `true` 却什么都不做

**【标准答案】**

> 返回 `true` 表示事件已被消费，不再向下传递；不执行动作是一次主动拦截，不是逻辑遗漏。

① **触发条件**：三个条件同时成立才拦截，选区为空、`$head.parentOffset === 0`、父节点是 `tableParagraph`，少一个条件正常的删字就会被吞掉。
② **拦截动机**：默认的块级退格会把空块并入前一个块，表格被并进去等于整张表消失，这是最难恢复的误操作之一。
③ **边界**：只在单元格内容最前面生效，光标在单元格中间或选中文字时，退格照常工作。
④ **取舍**：用户失去了「在表格前合并出一个空块」的快捷路径，需要另给入口，比如块菜单里的删除。

**【机制串联】**

按下 Backspace → keymap 命中本扩展 → 三个条件全真 → 返回 `true` 但不派发事务 → 事件被消费，浏览器与后续扩展都不再处理 → 文档不变。

**【场景延伸】**

- 如果用户在第一个单元格开头连按两次退格，产品期望通常是删掉整张表，需要单独定义连击或提供块菜单删除入口。
- 如果表格前面存在段落，更符合直觉的做法是把表格整体前移合并进上一段，而不是直接拦掉。

**【追问】**

- 返回 `false` 会怎样？答：事件继续下传，命中块级退格的「并入前块」分支，表格被并进上一段，几乎无法恢复。
- 那用户想删整张表走哪条路？答：走块级菜单或选中整块后删除，不靠退格，这条路径也更容易加二次确认。

**【易错】** 把「返回 `true`」解释成「执行了删除」。消费事件与执行动作是两件事，这里只做了前者。

## 参考文档

### 标准 API

| API | 用途 | 官方文档 |
|---|---|---|
| `Element.getBoundingClientRect` | 手柄与浮层的绝对定位 | [MDN · getBoundingClientRect](https://developer.mozilla.org/zh-CN/docs/Web/API/Element/getBoundingClientRect) |
| `document.elementsFromPoint` | 穿透手柄浮层命中单元格 | [MDN · elementsFromPoint](https://developer.mozilla.org/zh-CN/docs/Web/API/Document/elementsFromPoint) |
| `Element.closest` | 从事件目标向上找单元格 | [MDN · closest](https://developer.mozilla.org/zh-CN/docs/Web/API/Element/closest) |
| `MutationObserver` | 过滤插件对表格内部 DOM 的改动 | [MDN · MutationObserver](https://developer.mozilla.org/zh-CN/docs/Web/API/MutationObserver) |

### 第三方库

| 库 | 用途 | 官方文档 |
|---|---|---|
| `prosemirror-tables` | `columnResizing`、`tableEditing`、`TableView` | [prosemirror-tables](https://github.com/ProseMirror/prosemirror-tables) |
| `prosemirror-tables` | 表格命令（`addRowBefore`、`mergeCells` 等） | [prosemirror-tables · GitHub](https://github.com/ProseMirror/prosemirror-tables) |
| `@tiptap/extension-table-cell` | `TableCell` 的默认 content 与解析规则 | [Tiptap · TableCell](https://tiptap.dev/docs/editor/extensions/nodes/table-cell) |
| `@tiptap/extension-table-header` | `TableHeader` 的继承与改写 | [Tiptap · TableHeader](https://tiptap.dev/docs/editor/extensions/nodes/table-header) |
| `@tiptap/extension-table-row` | 行节点的 content 约束 | [Tiptap · TableRow](https://tiptap.dev/docs/editor/extensions/nodes/table-row) |

### 验证工具链

| 工具 | 用途 | 官方文档 |
|---|---|---|
| ProseMirror 官方示例 | 对照表格 schema 与命令行为 | [ProseMirror · 示例](https://prosemirror.net/examples/) |

## 总结

表格这块的核心不是「怎么画一张表」，而是「在哪一层把能力卡住」。

- **节点层级**：`table` → `tableRow` → `tableCell` / `tableHeader` → `tableParagraph`，四层各有 content 约束。
- **内容窄口**：单元格的 content 被 `extend` 成 `tableContent`，组里只有一个 `inline*` 的段落，图片、代码块、嵌套表格全部进不去。
- **视图包装**：继承 `TableView` 补 `blockContent` 外壳，`columnResizing` 的 `View` 必须传 `null`，否则自定义视图是死代码。
- **列宽参数**：`cellMinWidth` 35 是拖拽下限，`defaultCellMinWidth` 120 是空列默认宽，两者别混。
- **键盘语义**：单元格内 Enter 插 `hardBreak`，单元格开头 Backspace 直接吞掉，两个拦截都在 `TableExtension` 里。
- **手柄实现**：DOM 遍历命中单元格，`getBoundingClientRect` 定位浮层，`elementsFromPoint` 穿透手柄，坐标向内夹 1px。
- **能力边界**：合并单元格与单元格内嵌块在这套 schema 下都没有接线，底层库有能力不代表产品有入口，写结论前先 grep。

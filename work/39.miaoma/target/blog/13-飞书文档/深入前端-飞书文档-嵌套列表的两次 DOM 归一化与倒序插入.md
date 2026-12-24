# 深入前端：飞书文档-嵌套列表的两次 DOM 归一化与倒序插入

## 纲要

HTML 里的嵌套列表天然写成 `li > ul`，块模型却把子列表当作父列表项的兄弟块组。解析器接收外部 HTML 之前，必须先做两次 DOM 归一化：第一次把嵌在列表项里的子列表提升到父列表项之后，第二次把相邻的列表项与列表打包成块容器与块组。

这两步都很短，却藏了几个容易写错的点。`getChildIndex` 数的是 `childNodes`，包含文本节点；被提升列表之后的兄弟节点要先取快照再删除；插回时要反转数组，因为每次插入都紧贴列表右侧；第二次归一化的选择器是 `li + ul`，依靠第一次产生的相邻关系。本文只讲三层嵌套下的这两次变换与倒序插入，不重述有序列表编号的增量归一化。

## 一、入口只做三件事

公开入口接受 HTMLElement 或 HTML 字符串。字符串路径先用 `document.implementation.createHTMLDocument` 建一个脱离主文档的 Document，再把字符串塞进临时 div，避免直接在宿主页面上执行解析副作用。

```typescript
// 节选自 api/parsers/html/util/nestedLists.ts L102-L118
// prevent XSS, similar to https://github.com/ProseMirror/prosemirror-view/.../clipboard.ts
let _detachedDoc: Document | null = null
function detachedDoc() {
    return _detachedDoc || (_detachedDoc = document.implementation.createHTMLDocument('title'))
}

export function nestedListsToDocStructure(elementOrHTML: HTMLElement | string) {
    if (typeof elementOrHTML === 'string') {
        const element = detachedDoc().createElement('div')
        element.innerHTML = elementOrHTML
        elementOrHTML = element
    }
    liftNestedListsToParent(elementOrHTML)
    createGroups(elementOrHTML)
    return elementOrHTML
}
```

入口本身不改结构，只串起两个函数与一个缓存的 Document。传 HTMLElement 时直接原地修改并返回同一个节点，容器取证确认字符串入口也返回节点且产出两个块组。

## 二、第一次归一化：提升子列表并倒序放回兄弟

第一步的目标是把 `li > ul` 变成 `li + ul`。

```typescript
// 节选自 api/parsers/html/util/nestedLists.ts L6-L12、L36-L59
function getChildIndex(node: Element) {
    return Array.prototype.indexOf.call(node.parentElement!.childNodes, node)
}

function isWhitespaceNode(node: Node) {
    return node.nodeType === 3 && !/\S/.test(node.nodeValue || '')
}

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
            if (isWhitespaceNode(sibling)) return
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

这里的操作顺序不能改。`siblingsAfter` 在移除前取快照，否则列表一走，后面的兄弟位置就变了。列表先插到父列表项之后，再把兄弟包成新的 `li` 插回列表右侧。最后检查父列表项是否已经空了，空则删除。

### 为什么必须 reverse

`insertAdjacentElement('afterend', node)` 每次都把新节点紧贴参照元素的右侧。假设快照是 `[t1, t2]`：

| 插入顺序 | 每次插入后的排列 | 最终结果 |
|---|---|---|
| 不反转，依次插 t1、t2 | `[t1]`，`[t2, t1]` | t2 在 t1 前，顺序反了 |
| 反转后插 t2、t1 | `[t2]`，`[t1, t2]` | 与原顺序一致 |

所以 `reverse()` 不是为了倒序输出，而是为了抵消紧贴插入造成的逆序。这个技巧只在循环里使用 afterend 且参照元素固定时成立；若参照元素每次换成上一个新节点，就不需要反转。

`getChildIndex` 用 `childNodes` 而不是 `children`，意味着文本节点也占一个位置。输入没有格式化空白时，父列表项的子节点是 `[文本 B, ul, em t1, em t2]`，列表索引为 1，兄弟快照正好是两个 em。源码里那段注释的长例子也是按这个前提画的。

`isWhitespaceNode` 只跳过空白文本节点。空白兄弟被移除后不会包成新的 `li`，因此格式化用的缩进与换行不会变成空块。但若父列表项本身只剩空白文本，`childNodes.length` 不为零，空列表项不会被删除，这是一个可见的边界。

## 三、第二次归一化：相邻关系变成块容器与块组

第一步结束后，DOM 里出现 `li` 紧跟着 `ul` 或 `ol` 的形状。第二步就认这个相邻选择器。

```typescript
// 节选自 api/parsers/html/util/nestedLists.ts L84-L100
function createGroups(element: HTMLElement) {
    element.querySelectorAll('li + ul, li + ol').forEach(list => {
        const listItem = list.previousElementSibling as HTMLElement
        const blockContainer = document.createElement('div')

        listItem.insertAdjacentElement('afterend', blockContainer)
        blockContainer.append(listItem)

        const blockGroup = document.createElement('div')
        blockGroup.setAttribute('data-node-type', 'blockGroup')
        blockContainer.append(blockGroup)

        while (blockContainer.nextElementSibling?.nodeName === 'UL' || blockContainer.nextElementSibling?.nodeName === 'OL') {
            blockGroup.append(blockContainer.nextElementSibling)
        }
    })
}
```

每个命中的列表会生成一个新的 `div` 作为块容器，把前一个 `li` 移进去，再建一个带 `data-node-type` 的块组，最后把紧跟着的连续 `UL` 或 `OL` 全部吸进块组。

有两个细节值得注意。第一，`querySelectorAll` 返回静态 NodeList，处理父层列表时新增的 `div` 不会让当前批次重新计数，因此不会无限循环。第二，`while` 会吃掉所有相邻列表，不只是当前命中的那一个。如果第一次归一化后连续出现两个列表，它们会一起进同一个块组。

```mermaid
flowchart TD
    A["原始三层嵌套 li > ul"] --> B["liftNestedListsToParent"]
    B --> C["子列表提升到父列表项之后"]
    C --> D["兄弟快照倒序包装为 li 并插回"]
    D --> E["createGroups"]
    E --> F["li + ul 命中"]
    F --> G["新建 div 块容器"]
    G --> H["新建 data-node-type=blockGroup"]
    H --> I["连续 UL 或 OL 吸入块组"]
    I --> J["解析器按块容器与块组读取层级"]
```

## 四、三层嵌套的完整轨迹

容器使用 happy-dom 15.11.7，镜像为 `docker.1ms.run/library/node:20-alpine`，Node 20.20.2。命令前加 `MSYS_NO_PATHCONV=1`，使用 `--entrypoint sh`，先把目录复制到容器本地盘再跑。源码副本只去掉版权头并改掉脱敏标识符与注释链接，函数体一行未改。

输入是紧凑 HTML，故意不放格式化空白，并在两层嵌套列表后各放两个 `em` 兄弟：

```html
<ul>
  <li>A</li>
  <li>B<ul>
    <li>B1</li>
    <li>B2<ul><li>B21</li><li>B22</li></ul><em>u1</em><em>u2</em></li>
    <li>B3</li>
  </ul><em>t1</em><em>t2</em></li>
  <li>C</li>
</ul>
```

第一次归一化后的层级顺序：

| 位置 | 子元素序列 |
|---|---|
| 外层 B 的列表 | `li:B1`、`li:B2`、`ul`、`li:u1`、`li:u2`、`li:B3` |
| 内层 B2 的列表 | `li:B21`、`li:B22` |
| 父列表项文本 | `B` |

两个 `u` 兄弟按 `u1`、`u2` 原顺序出现，证明 `reverse()` 抵消了 afterend 的逆序。父列表项仍保留文本 `B`，所以没有被删掉。

第二次归一化后的 HTML 轮廓：

```html
<ul>
  <li>A</li>
  <div>
    <li>B</li>
    <div data-node-type="blockGroup">
      <ul>
        <li>B1</li>
        <div>
          <li>B2</li>
          <div data-node-type="blockGroup">
            <ul><li>B21</li><li>B22</li></ul>
          </div>
        </div>
        <li><em>u1</em></li>
        <li><em>u2</em></li>
        <li>B3</li>
      </ul>
    </div>
  </div>
  <li><em>t1</em></li>
  <li><em>t2</em></li>
  <li>C</li>
</ul>
```

容器统计得到两个 `data-node-type="blockGroup"`，对应 B 与 B2 两层子列表。B2 的块容器嵌在 B 的块组里，因此块模型读到的仍是三层结构，只是表达从嵌套 `li` 换成了父子块组。

## 五、退化输入暴露的边界

同一批容器实验还跑了三种退化输入，结论都来自实际输出。

| 输入 | 输出轮廓 | 说明 |
|---|---|---|
| 纯嵌套且父列表项只有子列表 | `ul > div > li:X + blockGroup > ul > li:Y` | 父项保留为 `li:X`（`X` 是文本节点），块组仍建立 |
| 父列表项含空白文本 | `li:X ` 保留，块组建立 | 空白节点使 `childNodes.length` 不为零 |
| 平铺列表 | 原样返回 | 没有 `li > ul`，两步都无事可做 |

第一种输入是 `<ul><li>X<ul><li>Y</li></ul></li></ul>`。第一次归一化后，子列表被提升，但父项里的 `X` 本身是文本节点，`childNodes.length` 为一，父项不会走到 `remove()` 分支，保留为 `li:X`。第二次仍能靠 `li + ul` 认领关系并建组，被包进去的就是这个 `li:X`，说明「父项只有嵌套列表」并不等于父项文本丢失。真正被判空的是那些连文本都没有、只放子列表的项——只有它们在提升后 `childNodes.length` 归零，才会被 `remove()` 删掉。

第二种输入把结尾空格换成三个空白字符。父项剩余一个空白文本节点，`childNodes.length` 为一，因此不被删除；这些空白兄弟在包装阶段被 `isWhitespaceNode` 跳过，不会变成空 `li`。这个差异说明「格式化空白会不会变成空块」取决于它挂在父项里还是挂在列表后面。

第三种平铺列表证明两个函数都是增量安全的：没有命中选择器时不做任何 DOM 修改，输出 HTML 与输入逐字相同。

## API 速览

| 符号 | 所属 | 作用 | 边界 |
|---|---|---|---|
| `nestedListsToDocStructure` | `api/parsers/html/util/nestedLists.ts` | 公开入口，串起两次归一化 | 原地修改并返回节点 |
| `liftNestedListsToParent` | 同文件 | 把 `li > ul/ol` 变成 `li + ul/ol` | 兄弟快照包含文本节点 |
| `createGroups` | 同文件 | 把相邻关系变成块容器与块组 | 吃掉连续多个列表 |
| `getChildIndex` | 同文件 | 取节点在 `childNodes` 中的索引 | 文本节点也计数 |
| `isWhitespaceNode` | 同文件 | 判断纯空白文本节点 | 只认 nodeType 3 |
| `detachedDoc` | 同文件 | 缓存脱离主文档的 Document | 字符串入口使用 |
| `data-node-type` | DOM 属性 | 标记块组 | 取值为 blockGroup |

## Demo 简单示例

下面这个页面可以直接打开。它把两次归一化拆成两个按钮，右侧分别打印子元素序列，最容易看清倒序插入是否生效。

```html
<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>两次归一化</title></head>
<body>
  <div id="src">
    <ul><li>A</li><li>B<ul><li>B1</li><li>B2<ul><li>B21</li><li>B22</li></ul><em>u1</em><em>u2</em></li><li>B3</li></ul><em>t1</em><em>t2</em></li><li>C</li></ul>
  </div>
  <button id="step1">只做第一次</button>
  <button id="step2">再做第二次</button>
  <pre id="out"></pre>
  <script>
    const html = document.getElementById('src').innerHTML
    const seq = root => Array.from(root.children).map(el => el.tagName.toLowerCase())
    const load = () => { document.getElementById('src').innerHTML = html }
    const report = label => {
      const box = document.getElementById('out')
      box.textContent += label + '\n' + document.getElementById('src').innerHTML + '\n\n'
    }
    document.getElementById('step1').onclick = () => {
      load()
      document.querySelectorAll('li > ul, li > ol').forEach(list => {
        const parent = list.parentElement
        const index = Array.prototype.indexOf.call(parent.childNodes, list)
        const rest = Array.from(parent.childNodes).slice(index + 1)
        list.remove()
        rest.forEach(s => s.remove())
        parent.insertAdjacentElement('afterend', list)
        rest.reverse().forEach(s => {
          if (s.nodeType === 3 && !/\S/.test(s.nodeValue || '')) return
          const li = document.createElement('li')
          li.append(s)
          list.insertAdjacentElement('afterend', li)
        })
        if (parent.childNodes.length === 0) parent.remove()
      })
      report('第一次之后：' + seq(document.querySelector('#src > ul')).join(' '))
    }
    document.getElementById('step2').onclick = () => {
      document.querySelectorAll('li + ul, li + ol').forEach(list => {
        const li = list.previousElementSibling
        const box = document.createElement('div')
        li.insertAdjacentElement('afterend', box)
        box.append(li)
        const group = document.createElement('div')
        group.setAttribute('data-node-type', 'blockGroup')
        box.append(group)
        while (box.nextElementSibling && /^(UL|OL)$/.test(box.nextElementSibling.nodeName)) {
          group.append(box.nextElementSibling)
        }
      })
      report('第二次之后：' + seq(document.querySelector('#src > ul')).join(' '))
    }
  </script>
</body>
</html>
```

把 `rest.reverse()` 那一行删掉，再点一次第一次按钮，`u1` 与 `u2` 的顺序会互换。这是观察倒序插入作用最快的方法。

## 项目难点与解决方案

**难点一：HTML 嵌套与块模型嵌套不是一回事。** 解决方式是用两次归一化把一种结构翻译成另一种，解析器只处理自己认识的形状。

**难点二：兄弟节点快照会被自己的删除动作破坏。** 解决方式是先取 `siblingsAfter`，再统一删除，最后从快照恢复。

**难点三：afterend 插入天然逆序。** 解决方式是插入前反转快照，用一次反转换回原始顺序。

**难点四：格式化空白会污染结构。** 解决方式是用 `isWhitespaceNode` 跳过纯空白文本节点，不把它们包成空列表项。

**难点五：静态 NodeList 与动态 while 混用容易出循环。** 解决方式是让 `querySelectorAll` 处理当前批次，`while` 只吞紧跟的连续列表，新增的块容器不会进入当前批次。

**难点六：字符串输入会带来宿主页面副作用。** 解决方式是缓存一个 `createHTMLDocument` 产出的脱离 Document，把字符串放在那里解析。

## 面试考点精讲

### 题目1：为什么要做两次归一化，而不是一步生成块组？

【标准答案】
① 两次变换的判据不同。第一次识别的是 `li > ul`，解决子列表嵌在列表项内部的问题；第二次识别的是 `li + ul`，解决相邻列表如何归属的问题。
② 判据有依赖关系。第二次的相邻选择器只有在第一次把子列表提升之后才成立，合并成一步就必须在同一次遍历里同时处理父子关系与相邻关系，复杂度更高。
③ 职责更清晰。第一次只做结构提升与兄弟恢复，第二次只做容器与块组包装，出错时可以快速定位是哪一步。
④ 静态 NodeList 更安全。两次遍历各自看到自己开始时的 DOM 快照，处理父层列表时新增的容器不会让当前批次重新计数。
⑤ 退化行为可观察。没有嵌套列表时第一次不改 DOM；没有相邻列表时第二步不改 DOM。拆开后可以为两阶段分别写断言，定位问题时也能先打印中间态 DOM，再决定是哪一步需要调整。

【场景延伸】
- 输入是平铺列表，两次归一化都会空跑，最终 DOM 与输入一致。
- 输入含四层嵌套，第一遍只处理当前批次的 `li > ul`，但静态列表里包含内层列表，逐项处理后会逐层提升，不需要再跑第二遍。

【追问】
- 为什么第二步用 `li + ul` 而不是 `ul` 的父节点判断？答：相邻选择器直接表达提升后的关系，不需要再回看父节点是谁。
- 一次遍历能不能完成？答：理论上可以，但要同时维护提升、兄弟顺序与分组三组状态，代码可读性会明显下降。
- 为什么查询结果是静态的会影响新增节点？答：`querySelectorAll` 返回快照，循环中新插入的 `div` 不会进入当前迭代，因此不会反复命中。

【易错】
把两步理解为「先删再加，再包一层」的同一件事。第一步保留文字与兄弟顺序，第二步只改变归属容器。另一个错误是以为 `li > ul` 提升后原文顺序会乱，实际上倒序插入正是为了保序。

### 题目2：为什么 siblingsAfter 必须反转，getChildIndex 又为什么数 childNodes？

【标准答案】
① 快照在删除前取。列表一旦 `remove`，后面的兄弟节点位置就失效，必须先转成数组保存。
② afterend 每次紧贴参照元素。连续把 `t2`、`t1` 插到同一个列表右侧，最终得到 `t2`、`t1`，与原始顺序相反。
③ 反转抵消逆序。先插快照末尾，再插靠前的节点，两次贴右侧插入后恢复原顺序。
④ 空白文本也要计入索引。`getChildIndex` 用 `childNodes` 是因为列表在 DOM 里可能紧跟文本节点，若用 `children`，索引会少算文本，导致兄弟快照错位。
⑤ 空白兄弟单独过滤。恢复时纯空白文本被 `isWhitespaceNode` 跳过，因此格式化缩进不会变成空列表项，这一处理也让格式化前后的 HTML 都能得到同样的块树。

【场景延伸】
- 列表项写作 `<li>B<ul>...</ul>尾注</li>`，尾注是文本兄弟，应该被包装成新的列表项而不是丢掉。
- 源码经过 Prettier 格式化，列表项里有换行与空格，这些空白节点不应出现在最终块树里。

【追问】
- 不反转会怎样？答：容器取证中兄弟顺序会变成 `u2`、`u1`，用户看到的内容顺序颠倒。
- 只数元素节点会怎样？答：索引指向错误位置，兄弟快照可能少掉文本节点，造成内容丢失。
- 空白兄弟被跳过后内容会丢吗？答：不会，纯空白只是格式化字符；非空白文本仍会被包成新的列表项。

【易错】
以为 `reverse()` 是在做倒序输出。它是为了抵消固定参照元素的 afterend 插入顺序。另一个错误是以为文本节点不重要，实际上列表项名称与尾注都可能是文本节点。

### 题目3：三层嵌套在块模型里为什么会出现两个 blockGroup，而不是三个？

【标准答案】
① 第一层是根列表。原始 `<ul>` 本身是顶层块，不需要额外块组来表示它的层级。
② 第二层对应 B 的子列表。第一次归一化把 B 内部的 `ul` 提升到 B 之后，第二次把它包进 B 的块组。
③ 第三层对应 B2 的子列表。B2 的 `ul` 同样被提升并包组，但这个块容器位于 B 的块组内部，所以形成嵌套。
④ 块组数等于「非根列表层级数」。三层嵌套只有两层需要相对父项表达，因此容器取证得到两个 `data-node-type="blockGroup"`。
⑤ 文本兄弟不产生块组。被包成 `li` 的 `u1`、`u2` 与 `t1`、`t2` 是普通兄弟块，不触发第二次归一化。
⑥ 块组数可以作为解析器的输入契约。若某个归一化实现产出三个块组，应先检查根列表是否被误包进块组，而不是急着在解析器里补兼容分支。

【场景延伸】
- 四层嵌套会出现三个块组，最内层块组位于倒数第二层块组的列表里，逐层计数即可验证。
- 一个列表项后面连续跟两个列表，`while` 会把它们都吸进同一个块组，块组数不随列表个数增加而增加。

【追问】
- 根列表为什么不需要 blockGroup？答：它是顶层容器，没有相对父列表项的归属关系需要表达。
- 连续两个列表为什么进同一个块组？答：`createGroups` 的 `while` 会吞掉所有相邻的 `UL` 或 `OL`。
- 怎么验证块组数量？答：对归一化后的根节点查询 `data-node-type="blockGroup"`，容器取证中的三层样例得到两个。

【易错】
把嵌套深度直接等同于块组数量。正确的对应关系是块组数等于不含根列表的层级数。另一个错误是以为块组属性可以随意命名，解析器正是按 `data-node-type` 的值识别它。

## 参考文档

- https://developer.mozilla.org/en-US/docs/Web/API/Element/insertAdjacentElement
- https://developer.mozilla.org/en-US/docs/Web/API/NodeList
- https://developer.mozilla.org/en-US/docs/Web/API/Node/childNodes
- https://developer.mozilla.org/en-US/docs/Web/API/Document/implementation
- https://developer.mozilla.org/en-US/docs/Web/API/HTMLUListElement
- https://prosemirror.net/docs/guide/#dom
- https://github.com/capricorn86/happy-dom

## 总结

嵌套列表归一化是一条很短但顺序高度敏感的链路。第一次把 `li > ul` 提升为兄弟，中途用快照保存后续兄弟，再用反转抵消 afterend insertion 的逆序；第二次把 `li + ul` 包成块容器与块组，用 `while` 吸收连续列表。三步的关键分别是快照、反转与静态 NodeList。

三层嵌套的容器取证给出了两个块组，兄弟顺序保持原样，空白节点被跳过，平铺输入原样返回。记住这些判据，比记住 DOM API 更重要：结构变换的正确性从来不看文字是否大致正确，而要看节点顺序、容器归属与退化输入是否都符合预期。

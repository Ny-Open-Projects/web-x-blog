# 深入前端: Vue3-拖拽落点计算与嵌套容器命中判定

> 拖拽的难点不在「拖起来」，而在「放下去」。指针坐标要先换算成容器坐标，再判定归属哪个容器、插到第几位，最后换算成一次树结构变更。本文按命中、归属、索引、提交四步拆开落点计算，并给出嵌套容器场景下的判定顺序与常见偏差来源。

## 纲要

- 拖拽要解决的四件事
- 容器与可拖拽项的角色划分
- 四组坐标参照与换算关系
- 落点计算：命中、归属、索引、反馈
- 边缘判定与阈值抖动
- 嵌套容器：从内到外找归属
- 空容器与占位元素的命中问题
- group 与 copy、move 的行为差异
- 与集中状态同步：一次提交，多次预览
- 自动滚动与拖拽期间的性能
- 树结构变更的实现
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 拖拽要解决的四件事

无代码平台的编排放到最后都会落到拖拽上。用户从左侧物料面板拿起一个块，拖到画布里的某个位置，松手，页面结构变了。这中间要连续回答四个问题。

第一，指针现在在哪个容器上。画布可能有分栏、有嵌套容器、有浮层，指针下方可能叠着三四个元素，要先确定这次拖拽的服务对象。

第二，这个容器允不允许接收。左侧面板的物料可以拖进画布，画布里的块不能拖回物料面板，这是 `group` 的职责；某些容器锁定后也不接收新块。

第三，插到第几位。同一个容器里已有五个块，指针停在第三个块的上半部分，应该插在它前面还是后面，这要靠边缘判定。

第四，结构怎么改。是移动还是复制，源容器要不要删掉原节点，目标容器的 `children` 数组插到哪个下标，最后一次性写回 store。

实现上通常先搭容器与可拖拽项的组件，再配 `group` 与方向，最后处理事件与数据。这个顺序是合理的：先把「能拖、能放」跑通，再抠落点精度。

## 容器与可拖拽项的角色划分

本例把拖拽能力拆成两个基础组件，一个容器，一个可拖拽项。这个划分对应任何拖拽库的心智模型。

```typescript
// 容器：提供一个可放置区域
export const DndContainer = defineComponent({
  props: {
    tag: { type: String, default: 'div' },
    group: { type: String, default: 'blocks' },
    direction: { type: String, default: 'vertical' },
    behavior: { type: String, default: 'move' },
  },
  setup(props, { slots }) {
    const el = ref<HTMLElement>()
    let instance: Sortable | null = null

    onMounted(() => {
      if (!el.value) return
      instance = Sortable.create(el.value, {
        group: { name: props.group, pull: props.behavior === 'copy' ? 'clone' : true },
        direction: props.direction,
        animation: 150,
        ghostClass: 'dnd-ghost',
        chosenClass: 'dnd-chosen',
      })
    })

    onBeforeUnmount(() => instance?.destroy())

    return () => h(props.tag, { ref: el }, slots.default?.())
  },
})
```

```typescript
// 可拖拽项：只声明自己是可拖的
export const DndDraggable = defineComponent({
  props: { tag: { type: String, default: 'div' } },
  setup(props, { slots }) {
    return () => h(props.tag, { class: 'dnd-draggable' }, slots.default?.())
  },
})
```

容器负责创建 `Sortable` 实例，可拖拽项只负责打标记。库通过容器上的实例扫描子节点，识别哪些是 `draggable`，所以可拖拽项本身不需要注册任何逻辑。

这里用 `defineComponent` 而不是 `<script setup>`，原因是封装通用组件时 `render` 函数更直接：`tag` 是动态的，容器可能渲染成 `div`、`ul` 或 `section`，用 `h(props.tag, ...)` 一行解决，模板写法要写一堆 `v-if`。

`onBeforeUnmount` 里的 `instance.destroy()` 不能漏。拖拽库会在容器上挂全局事件与 `MutationObserver`，不销毁就会在组件卸载后继续监听，页面切几次就多几份监听。

## 四组坐标参照与换算关系

落点算错，八成是坐标系混了。浏览器里同时存在四组坐标参照：

| 坐标 | 来源 | 参照物 | 是否受滚动影响 |
|---|---|---|---|
| `clientX/Y` | 鼠标或指针事件 | 视口左上角 | 不受页面滚动影响 |
| `pageX/Y` | 鼠标事件 | 文档左上角 | 含页面滚动偏移 |
| `offsetX/Y` | 鼠标事件 | 事件目标的内边距边缘 | 受目标元素影响 |
| `getBoundingClientRect()` | 元素 | 视口左上角 | 不受页面滚动影响 |

拖拽落点最稳的组合是 `clientX/Y` 加 `getBoundingClientRect()`。两者都以视口为参照，直接相减就是元素内的相对坐标，不需要减 `scrollTop`，也不需要加 `offsetLeft`。

三个常见错误都出在这里。

用 `pageX/Y` 去减 `getBoundingClientRect()`，页面滚动后整体偏移一个 `scrollY`，表现为「滚动越多，落点越偏」。

用 `offsetX/Y` 做跨元素判定，它参照的是事件目标，指针从子元素移到父元素时数值会突变，完全不能用于容器级别判断。

忽略 CSS 缩放。`getBoundingClientRect()` 返回的是缩放后的视觉尺寸，`transform: scale(0.5)` 之后，`rect.width` 是原来的一半，但内部布局坐标还是原尺寸，用视觉坐标去算索引会整体偏一倍。画布有缩放功能时必须除以缩放比。

没有缩放的场景直接用库的默认实现就够。做可视化画布时这一条必须自己处理，否则 50% 缩放下拖拽会飘。

## 落点计算：命中、归属、索引、反馈

```mermaid
flowchart TD
  A[指针移动] --> B[取 clientX clientY]
  B --> C[找指针下的元素]
  C --> D{是容器还是项}
  D -->|项| E[向上找最近的容器]
  D -->|容器| F[直接作为候选]
  E --> G{group 是否允许}
  F --> G
  G -->|不允许| H[继续向外找]
  G -->|允许| I[计算插入索引]
  I --> J[渲染占位线]
  J --> K[松手提交结构变更]
```

第一步是命中。最直接的做法是 `document.elementFromPoint(clientX, clientY)`，拿到指针最上层的元素，再沿父链向上找容器。这个 API 的优点是不依赖事件冒泡，浮层、`pointer-events` 都不会干扰；缺点是拖拽期间通常有一个跟随指针的 ghost 元素，它会挡住指针，必须先给它设 `pointer-events: none`，否则 `elementFromPoint` 永远返回 ghost 自己。

第二步是归属。从命中元素往上走，遇到的第一个 `group` 允许接收的容器，就是这次拖拽的目标容器。找不到就保持上一次的有效目标，不要清空，否则指针移到画布外时占位线会闪烁。

第三步是索引。拿到目标容器后，遍历它的直接子项，用每个子项的矩形做判定：

```typescript
function getInsertIndex(container: HTMLElement, pos: { x: number; y: number }, axis: 'x' | 'y') {
  const children = Array.from(container.children).filter(
    (el) => !el.classList.contains('dnd-ghost')
  )

  for (let i = 0; i < children.length; i++) {
    const rect = children[i].getBoundingClientRect()
    const middle = axis === 'y' ? rect.top + rect.height / 2 : rect.left + rect.width / 2
    const pointer = axis === 'y' ? pos.y : pos.x
    if (pointer < middle) return i
  }
  return children.length
}
```

这段逻辑是「指针在某个子项中线之前就插在它前面」。竖向排列时比 `clientY` 与子项中线，横向排列时比 `clientX`。子项高度不一致时，用中线判定比用上边缘更符合直觉，因为用户感知的落点是「我停在这个块的上半还是下半」。

第四步是反馈。索引算出来要立刻渲染一条占位线或一个占位块，让用户知道松手后会插在哪。没有反馈的拖拽，用户只能靠猜。

## 边缘判定与阈值抖动

中线判定有个副作用：指针停在两个块的交界处轻微抖动时，索引会反复切换，占位线跳来跳去。

工业级拖拽库用阈值解决。SortableJS 的 `swapThreshold` 表示「中间换位区占元素的比例」，默认是 1，换位区覆盖整个元素，指针越过中线就会换位；调到 0.65 时，换位区只占元素中间 65%，两侧各留出 `(1 - 0.65) / 2` 的缓冲区，指针要越过中点更多距离才换，而不是「越过 65% 的位置才换」。`invertSwap` 则在容器排列方向与指针移动方向相反时反转判定，避免「往下拖却往上插」的错位感。

自己实现时的简化方案是加一个滞回区间：当前索引是 2，指针要越过第 3 项中线的 60% 才切到 3，往回要越过 40% 才切回 2。这样交界处有一小段不敏感区，视觉上稳定很多。

还有一种抖动来自占位元素本身。占位块插入后，容器总高度变了，后续子项的矩形整体下移，下一次计算时索引又变了。处理办法是把占位块从判定列表里排除（上面的代码用 `dnd-ghost` 类过滤），或者用绝对定位的细线做反馈，不占据文档流。

## 嵌套容器：从内到外找归属

画布里有分栏时，指针可能同时落在三个容器的范围内：外层页面容器、分栏容器、某一列容器。判定顺序必须是从内到外。

```typescript
function resolveTarget(start: Element | null, group: string): HTMLElement | null {
  let node: Element | null = start
  while (node) {
    if (node instanceof HTMLElement && node.dataset.dndContainer === group) {
      return node
    }
    node = node.parentElement
  }
  return null
}
```

三个约束。

第一，必须用 `parentElement` 而不是 `parentNode`，跳过文本节点与注释节点，少一层类型判断。

第二，容器标记用 `data-*` 属性而不是 `class`。`class` 会被业务样式复用，`querySelector` 容易命中无关元素；`data-dnd-container` 语义唯一，选择器也快。

第三，`group` 要参与判定。同一个位置可能叠着两个不同 `group` 的容器（比如页面容器只收布局块，列容器只收内容块），向上找的时候要跳过不匹配的，不能停在第一个容器上。本例的 `group name` 配成 `blocks`，左右面板共用同一个组，所以物料能从左侧拖进画布；如果左右组名不同，拖拽会被库直接拒绝，连 `onDragOver` 都不触发。

嵌套还有一个隐式问题：内层容器为空时，高度可能是 0，指针根本进不去。解决办法是给空容器一个最小高度和占位提示（「拖入内容」），并保证这个提示元素的 `pointer-events` 不吞掉事件。很多平台里「空分栏拖不进东西」就是这个原因。

## group 与 copy、move 的行为差异

`group` 决定谁能拖到谁那里，行为决定拖过去之后源节点怎么处理。

| 行为 | 源容器 | 目标容器 | 典型场景 |
|---|---|---|---|
| `move` | 删除原节点 | 插入新节点 | 画布内调整顺序 |
| `copy` | 保留原节点 | 插入副本 | 从物料面板拖入画布 |

示例配置里把左侧物料面板设成 `behavior: 'copy'`，因为物料是「模板」，拖一次生成一个实例，源列表不能少东西。画布内部则用 `move`，拖动就是调整顺序。

`copy` 的实现要点是生成新 `id`。直接从源对象浅拷贝，`id` 会重复，选中态、拖拽态、属性面板全部串。正确做法是深拷贝整棵子树并重新生成每个节点的 `id`：

```typescript
function cloneBlock(block: BlockSchema): BlockSchema {
  return {
    ...block,
    id: nanoid(),
    props: structuredClone(block.props),
    children: block.children?.map(cloneBlock),
  }
}
```

`structuredClone` 只能克隆可序列化的值，`props` 里如果有函数或 DOM 引用会抛错。这也是 schema 里禁止放函数的原因之一。

`copy` 还有一个容易忽略的点：拖拽库在 `copy` 模式下会在松手瞬间把源节点复制到目标位置，DOM 上出现了两份，但 store 里只有一份。如果不阻止默认行为，等 Vue 下一次渲染就会还原，用户会看到「块闪一下又没了」。正确做法是在 `onEnd` 里读库给出的 `from`、`to`、`oldIndex`、`newIndex`，自己改 store，再让 Vue 重新渲染，DOM 由框架接管。

## 与集中状态同步：一次提交，多次预览

编排实现里有一条硬约束：画布上所有内容都来自一份集中状态。拖拽期间的所有视觉变化（占位线、ghost、高亮）都是临时的，只有松手才写回 store。

这个约束有两个好处。

第一，撤销重做容易实现。每次松手产生一个结构变更，压进历史栈即可。如果拖拽过程中每一步都写 store，历史栈会被几十条中间态塞满。

第二，渲染性能可控。拖拽期间每帧都在动，如果每帧都改响应式数据，整棵 block 树都会重渲染，五百个块直接卡死。把中间态放在局部变量或 DOM 上，只有松手那一次触发更新。

结构变更函数要处理三种情况：

```typescript
function applyDrop(
  page: PageSchema,
  dragId: string,
  targetId: string,
  index: number,
  behavior: 'move' | 'copy'
) {
  const source = findBlock(page.blocks, dragId)
  if (!source) return

  const node = behavior === 'copy' ? cloneBlock(source) : source

  if (behavior === 'move') removeBlock(page.blocks, dragId)

  const target = findBlock(page.blocks, targetId)
  if (!target) return
  target.children = target.children ?? []
  target.children.splice(adjustIndex(index, dragId, target), 0, node)
}
```

最麻烦的是 `adjustIndex`。移动场景下，如果源节点就在同一个容器的待插入位置之前，移除源节点后目标下标要减一，否则会插到预期的后一位。这个偏移是拖拽排序里最经典的 bug，表现为「往下拖一位，实际移动了两位」。

`copy` 场景不需要调整，因为源节点没被移除。所以 `adjustIndex` 只在 `move` 且源与目标同容器且源下标小于目标下标时减一。

## 自动滚动与拖拽期间的性能

页面比视口长时，用户拖到边缘要能自动滚动。实现方式是监听 `dragover`，指针进入容器上下各 50 像素的区间时启动一个 `requestAnimationFrame` 循环，按距离比例调整 `scrollTop`，离开区间或松手时停止。

三个细节。

阈值不要写死成 50 像素，按容器高度比例算更稳，比如上下各 10%。固定像素在超长页面上几乎滚不动。

滚动速度要与距离成正比，指针越靠近边缘滚得越快，线性映射就够用。

滚动会改变所有子项的矩形，缓存的 `getBoundingClientRect()` 立刻失效。要么每帧重算，要么在滚动时清空缓存。SortableJS 在滚动时会重新计算，自己实现时别忘这一步。

`dragover` 的触发频率很高，桌面端每秒可以到 60 次以上，移动端更密。在回调里做 DOM 查询、样式写入、响应式赋值都会掉帧。标准做法是把计算放进 `requestAnimationFrame`，一帧只算一次：

```typescript
let ticking = false

function onDragOver(e: DragEvent) {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    updateIndicator(e.clientX, e.clientY)
    ticking = false
  })
}
```

## 树结构变更的实现

拖拽最终要落到树上。树的查找、删除、插入三个操作都建议写成纯函数，输入是根数组，输出是新的根数组或原地修改，不要和组件状态耦合，方便单测。

```typescript
function findBlock(list: BlockSchema[], id: string): BlockSchema | null {
  for (const item of list) {
    if (item.id === id) return item
    if (item.children) {
      const hit = findBlock(item.children, id)
      if (hit) return hit
    }
  }
  return null
}

function removeBlock(list: BlockSchema[], id: string): boolean {
  const index = list.findIndex((item) => item.id === id)
  if (index > -1) {
    list.splice(index, 1)
    return true
  }
  for (const item of list) {
    if (item.children && removeBlock(item.children, id)) return true
  }
  return false
}
```

两个防御不能省。第一，禁止把容器拖进自己的子孙，否则树会变成环，渲染时无限递归。拖拽开始时就记下源节点的子树 `id` 集合，目标节点在这个集合里就直接拒绝。第二，插入前确认目标容器没有锁定、没有达到最大子项数，这些业务规则应该在 `applyDrop` 里统一校验，不要散落在事件回调里。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `Sortable.create` | `(el, options) => Sortable` | 在容器上创建拖拽实例 |
| `group.name` | `string` | 组名相同才能互相拖放 |
| `group.pull` | `boolean \| 'clone'` | `clone` 对应复制语义 |
| `direction` | `'vertical' \| 'horizontal'` | 排列方向，决定用哪个轴算索引 |
| `swapThreshold` | `number` | 换位阈值，缓解交界抖动 |
| `ghostClass` | `string` | 占位元素类名，判定时要排除 |
| `onEnd` | `(evt) => void` | 松手回调，含 from、to、oldIndex、newIndex |
| `elementFromPoint` | `(x, y) => Element \| null` | 取指针下最上层元素 |
| `getBoundingClientRect` | `() => DOMRect` | 元素视口矩形，注意缩放 |
| `requestAnimationFrame` | `(cb) => number` | 把高频计算压到一帧一次 |

## Demo 简单示例

一个不依赖第三方库的最小实现，覆盖命中、索引、占位与提交：

```vue
<script setup lang="ts">
import { ref } from 'vue'

interface Item {
  id: string
  title: string
}

const list = ref<Item[]>([
  { id: 'a', title: '区块 A' },
  { id: 'b', title: '区块 B' },
  { id: 'c', title: '区块 C' },
])

const draggingId = ref('')
const overIndex = ref(-1)
const containerRef = ref<HTMLElement>()

function onDragStart(e: DragEvent, id: string) {
  draggingId.value = id
  e.dataTransfer?.setData('text/plain', id)
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}

function calcIndex(clientY: number) {
  const container = containerRef.value
  if (!container) return -1
  const items = Array.from(container.querySelectorAll<HTMLElement>('[data-item]'))
  for (let i = 0; i < items.length; i++) {
    const rect = items[i].getBoundingClientRect()
    if (clientY < rect.top + rect.height / 2) return i
  }
  return items.length
}

function onDragOver(e: DragEvent) {
  e.preventDefault()
  overIndex.value = calcIndex(e.clientY)
}

function onDrop(e: DragEvent) {
  e.preventDefault()
  const id = e.dataTransfer?.getData('text/plain')
  if (!id || overIndex.value < 0) return
  const from = list.value.findIndex((it) => it.id === id)
  if (from < 0) return
  const [moved] = list.value.splice(from, 1)
  const to = overIndex.value > from ? overIndex.value - 1 : overIndex.value
  list.value.splice(to, 0, moved)
  draggingId.value = ''
  overIndex.value = -1
}
</script>

<template>
  <div
    ref="containerRef"
    class="list"
    @dragover="onDragOver"
    @drop="onDrop"
  >
    <template v-for="(item, index) in list" :key="item.id">
      <div v-if="overIndex === index" class="indicator" />
      <div
        data-item
        class="item"
        :class="{ dragging: draggingId === item.id }"
        draggable="true"
        @dragstart="onDragStart($event, item.id)"
      >
        {{ item.title }}
      </div>
    </template>
    <div v-if="overIndex === list.length" class="indicator" />
  </div>
</template>
```

`onDrop` 里的 `overIndex.value > from ? overIndex.value - 1 : overIndex.value` 就是前面说的下标修正，少了这一行，往下拖一位会变成两位。

嵌套容器版本只需把 `calcIndex` 换成先解析目标容器再算索引：

```typescript
function resolveContainer(start: Element | null): HTMLElement | null {
  let node = start
  while (node) {
    if (node instanceof HTMLElement && node.dataset.dropzone === 'block') return node
    node = node.parentElement
  }
  return null
}
```

## 项目难点与解决方案

### 难点一：拖拽后位置总是差一格

**现状**：在同一个列表里把第三个块拖到第五个位置，松手后它出现在第四个位置；往回拖则完全正确。

**原因**：先移除源节点再插入，下标基准变了。源下标 2 小于目标下标 4，移除后原来第 5 项变成第 4 项，仍按 4 插入就少了一位。反过来拖时源下标大于目标，移除不影响目标之前的项，所以不出错。

**解法**：插入前判断「同容器且源下标小于目标下标」，成立就把目标下标减一。把这段逻辑封成 `adjustIndex(from, to, sameParent)` 并加单测，覆盖同容器前移、后移、跨容器三种情况。

### 难点二：嵌套容器总是落到最外层

**现状**：画布分成两栏，往左栏里拖，占位线却总是出现在整个画布的最外层，松手后块成了画布的兄弟节点。

**原因**：命中判定用了 `closest('.container')`，从指针元素往上找时命中了外层第一个带该类的元素；或者内层容器没有独立标记，与外层共用同一个 class，`closest` 只能返回最近的，但最近的那个 class 恰好是外层。

**解法**：容器用 `data-dnd-container` 加 `group` 双重标记，向上遍历时逐层判断 `group` 是否匹配，不匹配继续往上；同时给空容器设最小高度与占位提示，保证指针能真的落进去。排查时打印 `elementFromPoint` 的结果与向上遍历的路径，一眼能看出停在了哪一层。

### 难点三：画布缩放后拖拽位置偏移

**现状**：画布支持 50%、75%、100% 缩放，100% 时拖拽准确，50% 时落点整体偏上一半，拖到中间会插到顶部。

**原因**：`getBoundingClientRect()` 返回缩放后的视觉尺寸，而 `clientY` 也是视觉坐标，两者相减得到的是视觉距离。子项的间距、元素高度在缩放后都减半，但代码里仍按未缩放的比例去和中线比较，或者用了缓存的原尺寸矩形。

**解法**：所有矩形都在当前缩放下实时获取，不做跨帧缓存；如果必须缓存，缓存时记录缩放比，使用时统一换算。更稳的做法是把指针坐标先除以缩放比，转换到画布内部坐标系，再与内部尺寸比较。

## 面试考点精讲

### 题目1：拖拽的落点是怎么算出来的？为什么会出现差一格

**【标准答案】**
> 落点计算分四步：`elementFromPoint` 命中元素、向上找允许接收的容器、遍历子项按中线判定插入索引、渲染占位反馈。差一格是因为先移除源节点再按原下标插入，基准发生了偏移。

① **坐标必须同源**：用 `clientX/Y` 配 `getBoundingClientRect()`，两者都以视口为参照，直接相减即可。混用 `pageY` 会引入滚动偏移，混用 `offsetY` 会在指针跨越子元素时突变。

② **索引按中线判定**：遍历目标容器的直接子项，指针在某个子项中线之前就插在它前面。子项高度不一致时中线比上边缘更符合用户感知，交界处加阈值可以避免跳变。

③ **下标修正只针对同容器前移**：移动场景下，源下标小于目标下标时要减一，因为移除源节点让目标之前的项整体前移了一位。跨容器或往回拖不需要修正，`copy` 也不需要。

④ **判定要排除占位元素**：占位块插入后会改变容器高度与后续子项的矩形，如果参与遍历，索引会反复跳。用类名或 `data-*` 过滤掉，或者用不占文档流的细线做反馈。

**【场景延伸】**
- 横向排列的标签栏要支持拖拽排序。答：把判定轴从 `clientY` 换成 `clientX`，比较子项的横向中线，其余逻辑不变，方向由容器的 `direction` 决定。
- 拖拽跨越多个不同 group 的容器。答：向上遍历时逐层校验 `group`，不匹配继续往上，全部不匹配就保持上一次的有效目标，避免占位线闪烁。

**【追问】**
- 为什么不用 `dragover` 的 `offsetY`？答：`offsetY` 参照事件目标，指针从子元素移到父元素时会突变，无法用于容器级判定。
- 占位线用绝对定位有什么好处？答：不占据文档流，不会改变子项矩形，索引计算稳定，也不会引起容器高度抖动。

**【易错】** 只在 `drop` 时计算一次索引，拖拽过程中没有反馈，用户松手前完全不知道会插到哪里。

### 题目2：嵌套容器怎么判定归属？空容器为什么拖不进去

**【标准答案】**
> 从指针命中元素开始沿 `parentElement` 向上遍历，遇到的第一个 `group` 匹配的容器就是归属。空容器拖不进去是因为高度为 0，指针没有可命中的区域。

① **顺序必须从内到外**：内层容器优先，外层兜底。用 `parentElement` 而不是 `parentNode`，跳过文本与注释节点，减少类型判断。

② **标记要用 `data-*` 加 group 双重校验**：`class` 会被业务样式复用，`closest` 容易命中无关元素；`data-dnd-container` 语义唯一，配合 `group` 判断避免落到不接收该类物料的容器上。

③ **空容器要有最小高度与占位提示**：高度为 0 时 `elementFromPoint` 命中的是父级，指针永远进不去。给一个 `min-height` 和一个「拖入内容」的提示层，提示层不能吞掉指针事件。

④ **禁止拖进自己的子孙**：把容器拖进它自己的子容器会形成环，渲染时无限递归。拖拽开始时收集源节点子树的 `id` 集合，目标命中集合内直接拒绝。

**【场景延伸】**
- 分栏容器里再放分栏。答：每层容器都带 `data-dnd-container` 与 `group`，向上遍历天然支持任意深度，但要限制最大嵌套层数，超过就拒绝拖入。
- 弹窗里的容器收不到拖拽。答：弹窗通常渲染在 `body` 下，与画布不在同一棵子树，指针事件能到但 DOM 层级判定会断，需要把弹窗容器的 `group` 与画布对齐，或用传送门统一挂载点。

**【追问】**
- 为什么要用 `elementFromPoint` 而不是事件的 `target`？答：拖拽期间事件 `target` 常常是源元素或 ghost，`elementFromPoint` 直接按坐标取最上层元素，结果更可靠。
- ghost 元素为什么会挡住命中？答：ghost 跟随指针且在最上层，`elementFromPoint` 会返回它，必须设 `pointer-events: none` 让它对命中透明。

**【易错】** 用 `closest('.container')` 找容器，命中了视觉上最外层但 group 不匹配的壳，导致物料永远落不到正确的栏里。

### 题目3：拖拽过程中要不要实时改 store？copy 和 move 有什么区别

**【标准答案】**
> 不要。拖拽期间的占位、高亮都是临时视觉状态，松手时提交一次结构变更。`move` 删除源节点并插入目标，`copy` 保留源节点、插入重新生成 id 的副本。

① **一次提交保证可撤销**：每次松手产生一条历史记录，撤销重做栈清晰。拖拽过程中每帧写 store，会塞进几十条中间态，撤销一次只回退一帧，体验灾难。

② **一次提交保证性能**：拖拽期间每帧改响应式数据会让整棵 block 树重渲染，几百个块直接掉帧。中间态放局部变量或直接操作 DOM，松手才触发一次更新。

③ **`copy` 必须重新生成 id**：直接浅拷贝会让两棵树共用同一个 `id`，选中态、属性面板、拖拽定位全部串。深拷贝时对每个节点重新生成 `id`，`props` 用 `structuredClone` 复制。

④ **松手后要让框架接管 DOM**：`copy` 模式下拖拽库会在松手瞬间复制一份 DOM，如果不同步改 store 并触发重渲染，Vue 下次更新会把它还原，用户看到块闪一下消失。读库给出的 `from`、`to`、`oldIndex`、`newIndex` 改数据，DOM 交给框架。

**【场景延伸】**
- 需要支持拖拽中途取消。答：按 Esc 时清空临时状态、移除占位、不写 store，DOM 由库的 `cancel` 或手动还原，保证数据与视图一致。
- 需要拖拽生成副本但保留原块的位置。答：用 `copy` 语义，源不变、目标插入克隆；若希望原块删除则用 `move`，两者不能靠一个布尔值在不同容器间混用。

**【追问】**
- 拖拽期间的高亮状态放哪里？答：放组件局部状态或独立的 `provide` 上下文，只有命中的块去读，不要放进全局页面 store。
- 如何阻止把父容器拖进自己的子容器？答：拖拽开始时收集源子树的所有 `id`，命中目标在这个集合内就直接拒绝，避免树成环。

**【易错】** 在 `dragover` 里直接 `list.splice` 调整顺序，导致每一帧都改数据、整页重渲染，还让撤销栈爆炸。

## 参考文档

- SortableJS 官方文档，配置项：https://sortablejs.github.io/Sortable/
- SortableJS 仓库，拖拽实现源码：https://github.com/SortableJS/Sortable
- MDN，Document.elementFromPoint：https://developer.mozilla.org/zh-CN/docs/Web/API/Document/elementFromPoint
- MDN，Element.getBoundingClientRect：https://developer.mozilla.org/zh-CN/docs/Web/API/Element/getBoundingClientRect
- MDN，HTML 拖放 API：https://developer.mozilla.org/zh-CN/docs/Web/API/HTML_Drag_and_Drop_API
- MDN，Pointer events：https://developer.mozilla.org/zh-CN/docs/Web/API/Pointer_events
- Vue 3 官方文档，渲染函数与 h：https://cn.vuejs.org/guide/extras/render-function.html

## 总结

落点计算是一条四步流水线：命中元素、解析归属容器、按中线算索引、渲染反馈。每一步都有明确的坐标参照，混用 `clientY` 与 `pageY`、忽略 CSS 缩放、用 `offsetY` 做跨元素判断，是三个最常见的偏差来源。

嵌套容器的判定顺序必须从内到外，靠 `data-*` 标记加 `group` 校验，空容器要给最小高度，源节点不能拖进自己的子孙。索引差一格来自「先删后插」的基准偏移，同容器前移要减一，这条必须单测覆盖。

拖拽期间只做视觉预览，松手才提交一次结构变更。`move` 删源插目标，`copy` 保留源并重新生成整棵子树的 `id`，提交后让 Vue 接管 DOM。守住这三条，拖拽才是可控的交互，而不是一堆补丁。

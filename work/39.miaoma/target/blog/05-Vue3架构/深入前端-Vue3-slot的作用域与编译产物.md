# 深入前端: Vue3-slot 的作用域与编译产物

> 插槽不是「把 DOM 塞进去」，而是父组件把一个返回 VNode 数组的函数交给子组件调用。理解这一点，才能解释为什么插槽内容拿不到子组件的数据，以及编译产物里那个 `_: 1` 到底在标记什么。

## 纲要

- 插槽解决的是什么问题
- 与 React 的 children 有什么本质差异
- 三种插槽形态：默认、具名、作用域
- 父组件侧的编译产物：slots 对象
- 子组件侧的编译产物：`renderSlot`
- `withCtx` 与渲染上下文归属
- 作用域插槽的数据流向
- `SlotFlags` 与更新粒度
- 插槽的响应性与常见坑
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 插槽解决的是什么问题

组件需要「留白」。一个卡片组件知道自己的边框、阴影、标题栏结构，但正文长什么样只有调用方知道。把正文写死在组件里，组件就失去复用价值；用 props 传字符串，又表达不了结构。

插槽就是这块留白的标准答案。父组件在子组件的标签内部写内容，子组件在自己的模板里用 `<slot>` 声明内容该放在哪。

```html
<!-- 子组件 Card.vue -->
<template>
  <div class="card">
    <slot />
  </div>
</template>
```

```html
<!-- 父组件 -->
<Card>
  <p>任意结构</p>
</Card>
```

这个机制可以概括为一句话：外部传进来的内容，会被绑定到子组件里 `slot` 声明的位置上。听起来像 DOM 操作，实际完全不是，这一点在后面看编译产物时会非常清楚。

## 与 React 的 children 有什么本质差异

React 里「一切皆 props」。父组件写在组件标签内部的内容，会作为 `props.children` 传进去，子组件直接渲染 `{props.children}` 就行。具名内容也是 props，`<Modal footer={<Button />} />` 就是一个普通属性。

Vue 的模板语法没有这种「任意表达式当属性」的能力，标签内部的内容必须有一个专门的接收口，这就是 `<slot>`。所以 Vue 把这类内容单独建模成 `slots`，与 `props` 平级但独立。

| 维度 | React children | Vue slot |
|---|---|---|
| 传递形式 | 普通 props 的一个字段 | 独立的 `slots` 对象 |
| 具名方式 | 自定义 prop | `<template #name>` |
| 作用域 | 闭包，直接访问父作用域 | 编译在父作用域，运行时绑定父实例 |
| 子传父 | 渲染函数调用或 context | 作用域插槽的 props |
| 更新粒度 | 随父组件重渲染 | 由 `SlotFlags` 标记是否动态 |

这个差异带来一个直接后果：Vue 的插槽内容虽然写在子组件标签里，但它的**编译作用域属于父组件**。模板里的变量来自父组件的 `setup`，不是子组件的。这就是「作用域插槽」这个概念存在的原因：如果父组件需要子组件的数据，必须由子组件通过 `<slot :item="x">` 显式传出来。

## 三种插槽形态：默认、具名、作用域

**默认插槽**没有名字，子组件用不带 `name` 的 `<slot>` 接收。父组件直接写在标签内部的内容全部归入默认插槽。这里有一个常见问题：如果子组件有多个 `<slot>`，父组件传入的所有内容都会被塞进第一个（或者全部塞进同一个），因为没有名字无法区分。

**具名插槽**解决多出口问题。子组件用 `<slot name="header">`、`<slot name="body">` 声明，父组件用 `<template #header>` 指定内容归属：

```html
<!-- 子组件 Layout.vue -->
<template>
  <header><slot name="header" /></header>
  <main><slot name="body" /></main>
  <footer><slot name="footer">默认页脚</slot></footer>
</template>
```

```html
<!-- 父组件 -->
<Layout>
  <template #header><h1>标题</h1></template>
  <template #body><p>正文</p></template>
</Layout>
```

`#` 是 `v-slot:` 的缩写。没写 `<template #name>` 而直接写内容的，归入默认插槽。

**作用域插槽**让子组件把内部数据交给父组件决定怎么渲染。典型场景是列表组件：子组件负责遍历与状态，父组件负责每一行的结构。

```html
<!-- 子组件 List.vue -->
<template>
  <ul>
    <li v-for="(item, index) in items" :key="item.id">
      <slot name="row" :item="item" :index="index">{{ item.name }}</slot>
    </li>
  </ul>
</template>
```

```html
<!-- 父组件 -->
<List :items="rows">
  <template #row="{ item, index }">
    <span>{{ index }} - {{ item.name }}</span>
  </template>
</List>
```

`{ item, index }` 是解构写法，等价于 `v-slot:row="slotProps"` 再用 `slotProps.item`。这个对象就是子组件 `<slot>` 上绑定的所有属性。

## 父组件侧的编译产物：slots 对象

模板编译之后，父组件传给子组件的第三个参数就是 slots 对象。下面这段是示意片段，已省略部分 import 与 patchFlag，重点看 slots 对象的结构：

```javascript
import { resolveComponent as _resolveComponent, createVNode as _createVNode, withCtx as _withCtx, openBlock as _openBlock, createElementBlock as _createElementBlock } from "vue"

export function render(_ctx, _cache) {
  const _component_List = _resolveComponent("List")
  return (_openBlock(), _createElementBlock("div", null, [
    _createVNode(_component_List, { items: _ctx.rows }, {
      row: _withCtx(({ item, index }) => [
        _createElementVNode("span", null, _toDisplayString(index) + " - " + _toDisplayString(item.name), 1 /* TEXT */)
      ]),
      _: 1 /* STABLE */
    })
  ]))
}
```

三个信息点。

第一，插槽内容是**函数**，不是 VNode 数组。`row` 的值是 `_withCtx(({ item, index }) => [...])`，一个接收插槽 props 返回 VNode 数组的函数。这解释了作用域插槽为什么能拿到子组件的数据：子组件调用这个函数时把 `item` 和 `index` 当参数传进来。

第二，`_withCtx` 负责绑定渲染上下文。它把当前父组件的实例记下来，函数执行时把 `currentRenderingInstance` 切回父实例，这样插槽内容里的组件解析、指令、`ref` 都归属父组件，而不是子组件。

第三，`_: 1` 是 `SlotFlags.STABLE`，表示这组插槽的结构是静态的、不会在每次渲染时变化。编译器还可能在有动态插槽名时标 `_: 2`（`DYNAMIC`），在 `v-for` 里传插槽时标 `_: 3`（`FORWARDED`）。

## 子组件侧的编译产物：renderSlot

子组件的 `<slot name="row" :item="item" :index="index">默认内容</slot>` 编译成一次 `renderSlot` 调用：

```javascript
import { renderSlot as _renderSlot } from "vue"

export function render(_ctx, _cache) {
  return (_openBlock(), _createElementBlock("li", null, [
    _renderSlot(_ctx.$slots, "row", { item: item, index: index }, () => [
      _createElementVNode("span", null, _toDisplayString(item.name), 1 /* TEXT */)
    ])
  ]))
}
```

`renderSlot` 的签名是 `renderSlot(slots, name, props, fallback, noSlotted)`。执行逻辑是：从 `slots` 里按名字取函数，取到就调用并传入 `props`，取不到就执行 `fallback` 生成默认内容。

```typescript
export function renderSlot(
  slots: Slots,
  name: string,
  props: Data = {},
  fallback?: () => VNodeArrayChildren,
  noSlotted = false,
): VNode {
  const slot = slots[name]
  if (slot) {
    const vnode = createVNode(Fragment, null, slot(props))
    vnode.slotScopeIds = ...
    return vnode
  }
  if (fallback) {
    return createVNode(Fragment, null, fallback())
  }
  return createVNode(Comment)
}
```

注意 `props` 是第三个参数，`fallback` 是第四个。上面是简化版，真实的 `renderSlot` 还会用 `ensureValidVNode` 检查插槽函数返回的 VNode，判空后才决定是否走 `fallback`。作用域插槽的「作用域」就是这里的 `props`：子组件把自己内部的数据打包成一个对象，作为实参交给父组件传来的函数。

## withCtx 与渲染上下文归属

`withCtx` 是理解插槽作用域的关键。它的实现简化后是这样：

```typescript
export function withCtx(fn: Function, ctx: ComponentInternalInstance | null = currentRenderingInstance, isNonScopedSlot?: boolean) {
  if (!ctx) return fn
  if ((fn as ContextualRenderFn)._n) {
    return fn
  }
  const renderFnWithContext = (...args: any[]) => {
    if (renderFnWithContext._d) {
      setBlockTracking(-1)
    }
    const prevInstance = setCurrentRenderingInstance(ctx)
    let res
    try {
      res = fn(...args)
    } finally {
      setCurrentRenderingInstance(prevInstance)
      if (renderFnWithContext._d) {
        setBlockTracking(1)
      }
    }
    return res
  }
  renderFnWithContext._n = true
  renderFnWithContext._c = true
  renderFnWithContext._d = true
  return renderFnWithContext
}
```

三个标记都是布尔值，不是实例：`_n` 表示函数已经带上下文（转发这类函数时直接返回原函数），`_c` 告诉 `renderSlot` 是否要临时关闭 block tracking，`_d` 是当前是否处于该状态的开关；`renderSlot` 调用前会把 `slot._d` 置为 false，调用后在 `finally` 里恢复。核心是 `setCurrentRenderingInstance(ctx)` 与恢复。插槽函数在**子组件渲染过程中**被调用，但执行时把「当前渲染实例」临时切回父组件。于是函数体里的 `_ctx` 指向父组件的 setup 返回值，`resolveComponent` 从父组件的组件表里找，`ref` 注册到父组件的 `refs` 上。

如果没有这层切换，插槽内容会被当成子组件的渲染产物，父组件模板里引用的变量全部找不到。

## 作用域插槽的数据流向

把两侧产物合起来看，一次作用域插槽的渲染是这样走的：

```mermaid
sequenceDiagram
    participant P as 父组件 render
    participant V as createVNode
    participant C as 子组件 render
    participant S as renderSlot
    P->>V: 传入 slots.row = withCtx(fn)
    V->>C: 创建子组件实例，保存 slots
    C->>S: renderSlot($slots, "row", { item, index })
    S->>S: 从 slots 取 row 函数
    S->>P: 调用 fn({ item, index })
    P->>P: setCurrentRenderingInstance(父实例)
    P-->>S: 返回 VNode 数组
    S-->>C: Fragment 包裹后返回
    C->>C: patch 到真实 DOM
```

数据方向很清楚：子组件通过 `props` 参数把数据「注入」到父组件的函数调用里，父组件决定这些数据怎么渲染，产出的 VNode 仍然挂在子组件的位置上。所以作用域插槽本质是「子组件提供数据，父组件提供模板」的控制反转。

## SlotFlags 与更新粒度

`_: 1` 这个标记不是装饰。它告诉运行时「这组插槽的结构是稳定的」，子组件更新时可以直接复用上次的 `$slots` 对象，不需要重新归一化。

| 标记 | 常量 | 含义 | 运行时行为 |
|---|---|---|---|
| `_: 1` | `STABLE` | 插槽函数固定，不随渲染变化 | 复用 `$slots`，跳过归一化 |
| `_: 2` | `DYNAMIC` | 插槽名或数量动态 | 每次更新重新收集 |
| `_: 3` | `FORWARDED` | 从上层透传的插槽 | 按需转发，保留来源信息 |

动态插槽名会触发 `DYNAMIC`：

```html
<template #[dynamicName]>内容</template>
```

编译后 `_: 2`，子组件的 `$slots` 每次渲染可能不同，运行时不能缓存。这也是动态插槽比静态插槽贵的原因。

另一个相关标记是 `PatchFlags.DYNAMIC_SLOTS`。当子组件的插槽内容可能变化时，`transformElement` 会给子组件 VNode 打上这个标记，`updateComponent` 时据此判断要不要更新 `instance.slots`。

## 插槽的响应性与常见坑

**坑一：以为插槽内容能访问子组件的数据。** 插槽函数编译在父组件作用域，`_ctx` 是父实例。子组件的数据只能通过 `<slot :x="x">` 显式传出，父组件用 `#default="{ x }"` 接。

**坑二：解构 `$slots` 导致响应性丢失。** `const { header } = useSlots()` 拿到的是当前快照，插槽变化不会更新这个变量。要传就传 `slots` 对象本身，或者用 `computed(() => slots.header?.())`。

**坑三：插槽内容每次渲染都是新 VNode。** 插槽函数每次调用都返回新数组，如果把它当 props 传给深层组件，浅比较会认为变了。需要稳定引用时，把插槽结果缓存进 `shallowRef`，或者用 `v-memo` 控制更新。

**坑四：默认内容与空插槽混用。** `<slot>默认</slot>` 在父组件没传内容时会渲染默认内容；传了空白的 `<template #default></template>` 也一样——`renderSlot` 用 `ensureValidVNode(slot(props))` 判空，空数组或只有注释节点都视为没有有效内容，照常回退到 `fallback`。只有插槽函数返回真实 VNode 才算自定义。要判断「是否传了有效内容」，不能只看 `slots.default` 是否存在，还得看它返回的 VNode 里有没有真实节点。

**坑五：在 `v-for` 里写插槽导致重复创建。** 每次循环都创建新的插槽函数，配合动态插槽名会退化成 `DYNAMIC` 或 `FORWARDED`，更新成本上升。能提到外层就提到外层。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `useSlots` | `() => Slots` | 在 `setup` 里拿到 `$slots` 对象 |
| `renderSlot` | `(slots, name, props?, fallback?) => VNode` | 子组件渲染插槽的运行时函数 |
| `withCtx` | `(fn, ctx?, isNonScopedSlot?) => Function` | 绑定插槽函数的渲染上下文 |
| `$slots` | `Slots` | 组件实例上的插槽集合，键为插槽名 |
| `v-slot` | 指令 | 声明具名插槽，缩写为 `#` |
| `SlotFlags` | 枚举 | `STABLE`、`DYNAMIC`、`FORWARDED` |
| `PatchFlags.DYNAMIC_SLOTS` | 位标记 | 提示运行时插槽内容可能变化 |

## Demo 简单示例

一个带默认值、具名、作用域三种插槽的完整例子：

```vue
<!-- components/DataList.vue -->
<script setup lang="ts">
defineProps<{ items: Array<{ id: number; name: string; score: number }> }>()
</script>

<template>
  <div class="list">
    <div class="head">
      <slot name="head">
        <span>默认表头</span>
      </slot>
    </div>
    <ul>
      <li v-for="(item, index) in items" :key="item.id">
        <slot name="row" :item="item" :index="index">
          <span>{{ item.name }}</span>
        </slot>
      </li>
    </ul>
    <div class="empty" v-if="!items.length">
      <slot name="empty">暂无数据</slot>
    </div>
  </div>
</template>
```

```vue
<!-- App.vue -->
<script setup lang="ts">
import DataList from './components/DataList.vue'
const rows = [
  { id: 1, name: '张三', score: 92 },
  { id: 2, name: '李四', score: 78 },
]
</script>

<template>
  <DataList :items="rows">
    <template #head>
      <strong>成绩单</strong>
    </template>
    <template #row="{ item, index }">
      <span :class="{ pass: item.score >= 90 }">{{ index + 1 }}. {{ item.name }}：{{ item.score }}</span>
    </template>
  </DataList>
</template>
```

用编译器看父组件的产物，能直接看到 `row` 与 `head` 两个函数、`_: 1` 标记，以及函数参数里的解构。

再看一个手动调用插槽函数的等价写法，帮助理解「插槽就是一个函数」：

```typescript
import { h, useSlots, computed } from 'vue'

export default {
  setup() {
    const slots = useSlots()

    const head = computed(() => {
      const fn = slots.head
      return fn ? fn() : [h('span', '默认表头')]
    })

    return () => h('div', null, [h('div', { class: 'head' }, head.value)])
  },
}
```

`slots.head()` 直接调用父组件传来的函数，返回值就是 VNode 数组。这里用 `computed` 包一层是为了在插槽变化时重新求值，直接解构 `const { head } = slots` 会拿到旧引用。

## 项目难点与解决方案

### 难点一：插槽透传多层组件后上下文错乱

**现状**：三层封装（基础表格 → 业务表格 → 页面），最外层写的插槽内容里访问不到页面组件的状态，或者 `ref` 挂到了中间层。

**原因**：每一层 `<slot>` 都会触发 `renderSlot` 调用上层传来的函数，`withCtx` 绑定的是「创建这个函数的组件」的实例。如果中间层用 `v-slot` 重新包裹并再次传给下层，没有正确转发插槽，上下文会在某一层被替换成中间层实例。

**解法**：中间层透传时直接把 `$slots` 整个传下去，不要逐个具名转发：`<Inner><template v-for="(_, name) in $slots" #[name]="scope"><slot :name="name" v-bind="scope || {}" /></template></Inner>`。这样每个插槽函数保持原来的 `withCtx` 绑定，上下文不会被截断。

### 难点二：动态插槽名导致全量更新

**现状**：一个配置驱动的表单渲染器，根据字段类型动态选择插槽名，列表滚动时明显掉帧。

**原因**：`<template #[name]>` 编译为 `_: 2 / DYNAMIC`，子组件每次更新都要重新归一化 `$slots`，无法复用；如果外层还在 `v-for` 里创建插槽函数，成本进一步放大。

**解法**：把动态插槽改成「固定的几个具名插槽 + 内部用 `v-if` 分支」，让编译器能标 `STABLE`；确实需要动态名的场景，把插槽内容抽成独立组件，用 `<component :is>` 渲染，避免每次都重建函数。

### 难点三：插槽默认内容与空状态判断冲突

**现状**：列表组件想做到「没数据时显示空状态、有数据时显示行」，结果父组件传了空插槽后依然显示默认内容，以为判空失效。

**原因**：`<slot name="empty">暂无数据</slot>` 的默认内容不只在「完全没传该插槽」时生效。父组件写了 `<template #empty></template>` 或条件渲染出空内容时，`slots.empty` 虽然存在，但返回的是空数组或仅注释节点；`renderSlot` 经 `ensureValidVNode` 判空后会回退到 `fallback`，所以默认内容照常出现。

**解法**：业务空态用数据长度判断，不要用插槽是否为空判断。用 `$slots.empty` 是否存在决定是否允许自定义，但要知道空的自定义插槽不会屏蔽默认内容；确实需要「传了就不显示默认内容」时，让插槽返回真实 VNode（哪怕是一个占位节点）。默认内容只做兜底，不承担业务空态逻辑。

## 面试考点精讲

### 题目1：作用域插槽的数据是怎么从子组件传到父组件的？编译后长什么样

**【标准答案】**

> 子组件把内部数据打包成对象，调用父组件传下来的插槽函数时作为实参传入，父组件用解构接住并决定怎么渲染。

① **父组件侧编译成一个函数**：`<template #row="{ item }">...</template>` 编译后是 slots 对象里的 `row: _withCtx(({ item }) => [...])`，值是一个接收插槽 props 返回 VNode 数组的函数，第三个参数整体带 `_: 1` 的 `STABLE` 标记。

② **子组件侧编译成 renderSlot**：`<slot name="row" :item="item">` 编译成 `_renderSlot(_ctx.$slots, "row", { item }, () => [fallback])`，第三个参数就是传给父组件函数的实参。

③ **withCtx 保证作用域归属**：插槽函数在子组件渲染过程中被调用，但 `withCtx` 会把 `currentRenderingInstance` 临时切回父实例，所以函数体里的 `_ctx` 是父组件的 setup 返回值，变量解析、组件查找、ref 注册都落在父组件上。

④ **返回值仍挂在子组件位置**：`renderSlot` 把 `slot(props)` 的结果用 `Fragment` 包成 VNode 返回，patch 时插到子组件模板声明的位置，所以 DOM 位置由子组件决定，内容结构由父组件决定。

**【机制串联】**

父组件 render 创建 slots 对象 → `createVNode(Child, props, slots)` → 子组件实例保存 `$slots` → 子组件渲染到 `<slot>` 调 `renderSlot` → 取 `slots.row` 并传入 `{ item }` → `withCtx` 切上下文 → 父函数返回 VNode → Fragment 包裹 → patch。

**【场景延伸】**

- 表格组件需要把「行数据 + 行索引 + 是否选中」三份信息交给使用方。答：`<slot name="row" :row="row" :index="i" :selected="isSelected(row)" />`，父组件解构三个字段，子组件不关心渲染结构。
- 插槽内容里要用子组件暴露的方法。答：把方法作为插槽 props 传出，`<slot :remove="() => remove(id)" />`，父组件调用它，不要试图通过 `$parent` 访问子组件实例。

**【追问】**

- 为什么插槽内容是函数而不是 VNode。答：因为要延迟到子组件渲染时才知道要不要渲染、传什么数据，函数可以带参调用，VNode 是立即求值的。
- `_: 1` 这个标记省了什么。答：标记插槽结构稳定，子组件更新时直接复用 `$slots`，跳过重新归一化与重新收集。

**【易错】** 说作用域插槽是「子组件把数据写进父组件的变量」。数据没有写回父组件，只是作为函数实参传入，父组件函数执行完就结束，子组件状态不会被修改。

### 题目2：为什么插槽内容访问不到子组件的数据？作用域边界在哪里

**【标准答案】**

> 因为插槽模板编译在父组件的作用域里，`_ctx` 指向父实例，子组件的数据对它是不可见的，除非通过插槽 props 显式传出。

① **编译期决定作用域**：插槽内容属于父组件的模板，`transformExpression` 给它加的标识符前缀是父组件的 `_ctx`，编译产物里写的是 `_ctx.xxx`，与子组件无关。

② **运行期由 withCtx 固定**：插槽函数被子组件调用时，`withCtx` 把 `currentRenderingInstance` 切回父实例，函数体里的组件解析、指令、ref 全部按父实例处理。所以即便调用栈在子组件里，作用域仍是父组件。

③ **数据只能单向显式传递**：子组件用 `<slot :item="item" />` 把数据作为 props 传出，父组件用 `#default="{ item }"` 接收。没有这条通道，父组件拿不到子组件内部状态，这是刻意的封装边界。

④ **反向访问会破坏封装**：如果允许插槽直接读子组件状态，子组件的内部实现就无法独立演进。Vue 用作用域插槽把「暴露什么」的决定权交给子组件，父组件只能使用被显式暴露的部分。

**【机制串联】**

父模板编译 → 插槽函数闭包捕获父 `_ctx` → 子组件 `renderSlot` 调用 → `withCtx` 设置父实例为当前渲染实例 → 函数体读取父状态 → 子组件数据只能通过 `props` 参数进入。

**【场景延伸】**

- 父组件想在插槽里调用子组件的 `focus` 方法。答：子组件通过 `expose` 暴露，父组件用模板 ref 调用，或者把方法作为插槽 props 传出，不要依赖作用域穿透。
- 插槽里用 `ref` 拿元素。答：ref 注册在父组件实例上，`onMounted` 时可用；如果插槽内容延迟渲染，需要配合 `nextTick` 或 `watch` 判空。

**【追问】**

- 子组件能修改插槽传出的对象吗。答：能改，但那是父子共享的引用，改了会影响子组件状态，属于反模式；需要修改时应该传回调让子组件自己改。
- 插槽内容里的 `v-model` 绑定的是谁的状态。答：绑定父组件作用域里的变量，因为编译作用域在父组件侧。

**【易错】** 认为插槽内容「渲染在子组件里所以属于子组件」。DOM 位置属于子组件，编译与响应式作用域属于父组件，两者是分开的。

### 题目3：具名插槽、动态插槽在编译期有什么区别？SlotFlags 影响什么

**【标准答案】**

> 具名插槽的名字是静态字符串，编译为固定的 slots 键并标 `STABLE`；动态插槽名是表达式，标 `DYNAMIC`，运行时每次更新都要重新收集。

① **静态具名插槽**：`<template #header>` 编译成 `{ header: _withCtx(fn), _: 1 }`，键名固定，结构稳定，子组件更新时直接复用 `$slots` 对象。

② **动态插槽名**：`<template #[name]>` 编译成带计算键的对象，标记为 `_: 2`（`DYNAMIC`）。每次渲染键可能不同，运行时必须重新归一化插槽集合，成本高于静态。

③ **转发插槽**：中间层把 `$slots` 原样传给下层时标 `_: 3`（`FORWARDED`），运行时知道这些插槽来自上层，更新时可以按来源判断是否需要重新创建。

④ **影响更新粒度而非渲染结果**：三种标记产出的 DOM 完全一样，差别在更新时要不要重新收集、要不要重新绑定上下文。静态插槽可以跳过这部分工作，动态插槽不能。

**【机制串联】**

模板解析 → `transformSlotOutlet` 与 `buildSlots` 收集插槽 → 静态名直接写键、动态名生成计算属性 → 写入 `SlotFlags` → 子组件 `initSlots` 按标记决定是否归一化 → 更新时按标记决定是否重建 `$slots`。

**【场景延伸】**

- 配置化表单根据字段类型选插槽。答：把动态名收敛成有限的几个具名插槽加 `v-if` 分支，编译器能标 `STABLE`，更新成本下降。
- 高阶组件透传所有插槽。答：`v-for` 遍历 `$slots` 并用 `v-bind="scope"` 转发，保持 `FORWARDED` 语义，不要手动挑几个具名插槽。

**【追问】**

- `PatchFlags.DYNAMIC_SLOTS` 和 `SlotFlags` 是一回事吗。答：不是。前者是子组件 VNode 上的 patch 标记，提示更新时要处理插槽；后者是 slots 对象自身的结构标记，决定是否复用。
- 插槽数量变化会触发什么。答：会改变 slots 对象的键集合，标 `DYNAMIC` 的组件每次更新都重新收集，标 `STABLE` 的组件如果键集合变了说明编译期判断有误，通常会退化为全量更新。

**【易错】** 把 `_: 1` 当成插槽数量。它是 `SlotFlags.STABLE` 的数值，与数量无关。

## 参考文档

- Vue 3 官方文档，插槽：https://cn.vuejs.org/guide/components/slots.html
- Vue 3 官方文档，作用域插槽：https://cn.vuejs.org/guide/components/slots.html#scoped-slots
- Vue 3 API 参考，useSlots：https://cn.vuejs.org/api/composition-api-setup.html#setup-context
- Vue 3 源码，`renderSlot`：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/helpers/renderSlot.ts
- Vue 3 源码，`componentSlots.ts`：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/componentSlots.ts
- Vue 3 源码，`withCtx`：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/componentRenderContext.ts

## 总结

插槽的本质是「父组件提供函数，子组件决定何时调用、传什么参数」。

父组件侧编译成 slots 对象，每个插槽是一个被 `withCtx` 包住的函数；子组件侧编译成 `renderSlot`，按名字取函数并传入插槽 props；`withCtx` 在调用时把渲染上下文切回父实例，保证作用域不串。

`SlotFlags` 决定更新成本：静态具名插槽标 `STABLE` 可复用，动态插槽名标 `DYNAMIC` 要重收集，透传插槽标 `FORWARDED` 要保留来源。作用域插槽则是这套机制上的控制反转：子组件交出数据，父组件交出模板。

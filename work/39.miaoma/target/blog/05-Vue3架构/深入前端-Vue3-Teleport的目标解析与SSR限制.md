# 深入前端: Vue3-Teleport 的目标解析与 SSR 限制

> Teleport 只改 DOM 的挂载位置，不改组件树的父子关系。理解这一点，才能解释为什么弹窗里的 `emit` 还能传给声明它的父组件，以及服务端渲染时为什么会水合失败。

## 纲要

- 场景：为什么弹窗必须脱离父容器
- Teleport 做了什么，没做什么
- 与 React createPortal 的对照
- 基本用法与 `to` 的三种取值
- 目标解析：从字符串到真实节点
- `disabled` 的两种挂载路径
- 多个 Teleport 指向同一目标的顺序
- 目标变化时的移动策略
- 事件冒泡与组件树的关系
- SSR 下的渲染与水合限制
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 场景：为什么弹窗必须脱离父容器

一个卡片列表里的每一张卡片都有一个「删除」按钮，点击后弹确认框。最直接的写法是把弹窗写在卡片组件里：

```html
<article class="card">
  <h3>标题</h3>
  <button @click="open = true">删除</button>
  <div class="modal" v-if="open">确认删除？</div>
</article>
```

问题立刻出现。`.card` 往往有 `overflow: hidden` 或 `transform`，弹窗被裁掉；卡片在 `position: relative` 的容器里，弹窗的 `position: fixed` 会以最近的祖先为参照；层级 `z-index` 受父级 `stacking context` 限制，怎么调都压不过导航栏。

这些问题的根源是同一个：弹窗的 DOM 位置被绑在了业务组件内部，而它的视觉层级需求是「挂到 body 下」。

最小验证：把 `hello` 包进 `<Teleport to="body">`，检查它会出现在 `body` 的直接子节点里，不在原来的容器内。

## Teleport 做了什么，没做什么

它做的事情只有一件：把子节点的真实 DOM 挂到指定容器里。

它不做的事情同样重要：

| 维度 | 是否改变 | 说明 |
|---|---|---|
| DOM 挂载位置 | 改变 | 子节点渲染到 `to` 指定的容器 |
| 组件父子关系 | 不改变 | `$parent`、`provide/inject` 仍按组件树 |
| 事件派发 | 不改变 | 组件自定义事件仍沿组件树传递 |
| 原生 DOM 事件冒泡 | 改变 | 按真实 DOM 树冒泡，父容器的监听收不到 |
| 响应式依赖 | 不改变 | 子节点读的仍是声明处的状态 |
| 样式作用域 | 可能改变 | scoped 样式的属性选择器仍生效，但继承样式受新容器影响 |

这张表解释了 Teleport 最容易被误解的地方。它是一次「DOM 层的搬运」，虚拟 DOM 树与组件树完全没动。所以弹窗里的 `emit('confirm')` 依然会传到声明它的父组件，`inject` 依然能拿到上层提供的依赖，`ref` 依然注册在原组件实例上。

## 与 React createPortal 的对照

React 的方案是 `createPortal(children, domNode)`，在渲染函数里调用，返回一个 React 节点。Vue 的方案是模板里的 `<Teleport>` 组件，编译成 `createVNode(Teleport, { to }, children)`。

两者的目标一致，差异在声明方式与生命周期细节：

| 维度 | React createPortal | Vue Teleport |
|---|---|---|
| 声明位置 | 渲染函数内调用 | 模板标签或渲染函数 |
| 目标 | 传入真实 DOM 节点 | `to` 支持选择器字符串或元素 |
| 关闭 | 不渲染即移除 | `disabled` 切换挂载位置 |
| 事件冒泡 | 按 React 树冒泡 | 组件事件按组件树，原生事件按 DOM 树 |
| SSR | 需要额外的收集与注水处理 | 服务端收集到 `teleports` 缓冲区 |

React 的 portal 事件按 React 树冒泡，是因为它有合成事件系统，事件绑定在根容器上靠组件树派发。Vue 没有全局合成事件，模板上的 `@click` 直接绑在真实元素上，所以冒泡遵循真实 DOM 结构。这个差异在「点击弹窗外部关闭」的逻辑里会直接体现出来。

## 基本用法与 to 的三种取值

```html
<Teleport to="body">
  <div class="modal">内容</div>
</Teleport>
```

`to` 接受三种形式：

| 形式 | 示例 | 解析方式 |
|---|---|---|
| CSS 选择器 | `to="#modal-root"` | `document.querySelector` 查找 |
| 真实元素 | `:to="elRef"` | 直接使用元素引用 |
| 动态表达式 | `:to="target"` | 每次更新重新解析 |

选择器形式最常用，但要注意它是**运行时**解析的。目标节点必须在 Teleport 挂载时已经存在，否则解析结果为 null，内容无处可挂。

```html
<div id="modal-root"></div>
<Teleport to="#modal-root">
  <div class="modal">内容</div>
</Teleport>
```

如果目标节点在 Teleport 之后才创建（比如由另一个异步组件渲染），需要等它出现再挂载，或者用一个 `v-if` 控制 Teleport 的渲染时机。

## 目标解析：从字符串到真实节点

编译之后，`<Teleport to="#modal-root">` 变成一次普通的 VNode 创建：

```javascript
import { createElementVNode as _createElementVNode, Teleport as _Teleport, openBlock as _openBlock, createBlock as _createBlock } from "vue"

export function render(_ctx, _cache) {
  return (_openBlock(), _createBlock(_Teleport, { to: "#modal-root" }, [
    _cache[0] || (_cache[0] = _createElementVNode("div", { class: "modal" }, "内容", -1 /* CACHED */))
  ]))
}
```

`Teleport` 是一个内置组件，它的实现是一个带 `process` 方法的对象。挂载阶段做三件事：

1. 用 `to` 解析目标容器，结果缓存在 `n2.target` 上。
2. 把子节点挂到目标容器里，而不是当前的 `container`。
3. 在目标容器末尾插入一个空的文本节点作为锚点，记在 `n2.targetAnchor` 上。

```typescript
const TeleportImpl = {
  process(n1, n2, container, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized, internals) {
    if (n1 == null) {
      const { to, disabled } = n2.props
      const target = (n2.target = resolveTarget(n2.props, internals.querySelector))
      if (disabled) {
        mountChildren(n2.children, container, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized)
      } else {
        mountChildren(n2.children, target, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized)
        insert((n2.targetAnchor = createText('')), target)
      }
    }
  },
}
```

`resolveTarget` 的逻辑很短：`props.to` 是字符串就 `querySelector`，是元素就直接用。找不到时开发环境会打印警告，生产环境静默，子节点根本不渲染。这是「Teleport 不生效」最常见的原因。

```mermaid
flowchart TD
    A[Teleport 开始 patch] --> B{首次挂载?}
    B -->|是| C[resolveTarget 解析 to]
    C --> D{解析到容器?}
    D -->|否| E[开发环境告警, 内容不渲染]
    D -->|是| F{disabled 为 true?}
    F -->|是| G[mountChildren 到原 container]
    F -->|否| H[mountChildren 到目标容器]
    H --> I[插入 targetAnchor]
    B -->|否| J{目标是否变化?}
    J -->|是| K[移除旧容器内容]
    K --> L[挂到新容器并重插锚点]
    J -->|否| M[正常 patch 子节点]
```

## disabled 的两种挂载路径

`disabled` 是一个布尔 prop，控制子节点挂到目标容器还是原地：

```html
<Teleport to="body" :disabled="isInline">
  <div class="modal">内容</div>
</Teleport>
```

`isInline` 为 true 时，子节点挂到 Teleport 在组件树中的原位置，效果等于没用 Teleport；为 false 时挂到目标容器。

这个开关的价值在于响应式布局。桌面端弹窗需要挂到 body 避免层级问题，移动端可能希望它就在文档流里。用 `disabled` 切换比渲染两套结构简单，切换时运行时会把子节点从一处移到另一处。

切换只移动 DOM 节点：组件实例与内部 `ref`、表单输入值、滚动位置全部保留，挂载与卸载钩子不会重跑；代价是一次跨容器的节点移动加锚点重定位，没有生命周期开销。能用 CSS 解决层级问题就不必切 `disabled`。

## 多个 Teleport 指向同一目标的顺序

同一页面有多个弹窗，都 `to="body"`，谁先谁后？答案是按挂载顺序追加，后挂载的在后。

这个顺序由 `targetAnchor` 保证。每个 Teleport 挂载时都会在目标容器末尾插入自己的锚点，后续插入的子节点都插在这个锚点之前，因此多个 Teleport 的内容不会互相穿插，各自保持连续。

```html
<Teleport to="#stack"><div>A</div></Teleport>
<Teleport to="#stack"><div>B</div></Teleport>
```

结果是 `#stack` 里依次为 A、B。如果 A 在 B 之后挂载（比如 A 由 `v-if` 延迟渲染），顺序就变成 B、A。层级控制不能依赖挂载顺序，应该用 `z-index` 显式管理。

## 目标变化时的移动策略

`to` 是动态的，从 `#a` 切到 `#b`，运行时走的不是重新挂载，而是移动：

```typescript
// 更新阶段的简化逻辑
const nextTarget = (n2.target = resolveTarget(n2.props, querySelector))
const targetChanged = prevTarget !== nextTarget
if (targetChanged) {
  if (prevTarget) remove(n1.children, prevTarget)
  insert(n2.children, nextTarget)
}
```

移动的好处是子组件实例保留，状态不丢；代价是需要处理锚点与子节点的顺序，多个 Teleport 共享目标时还要重新计算插入位置。更新阶段由 `moveTeleport` 处理这种移动，它的移动类型用数字标号区分（目标变化、disabled 翻转、重排各一种），而不是名为 `MoveType.REORDER` 的枚举；和普通节点移动相比，差别主要在锚点的处理上。

## 事件冒泡与组件树的关系

这是 Teleport 最需要想清楚的一点。

假设结构是这样的：

```html
<div class="page" @click="onPageClick">
  <Teleport to="body">
    <div class="modal" @click="onModalClick">内容</div>
  </Teleport>
</div>
```

点击 `.modal`，`onModalClick` 会触发，`onPageClick` 不会。因为 `.modal` 在真实 DOM 里是 `body` 的子节点，不在 `.page` 内部，原生事件冒泡不经过 `.page`。

但组件事件不同：

```html
<Modal @confirm="onConfirm">
  <Teleport to="body">...</Teleport>
</Modal>
```

`Modal` 内部 `emit('confirm')` 时，`onConfirm` 依然会被调用，因为 `emit` 走的是组件实例的 `vnode.props`，与 DOM 位置无关。

这个区分直接决定了「点击外部关闭」怎么写。用原生事件监听 `document` 判断 `contains` 是可行的；用父容器的 `@click` 拦截是无效的，因为事件根本不经过父容器。

`provide/inject` 同理。Teleport 里的组件仍然能 `inject` 到外层提供的依赖，因为注入链按组件树走，与 DOM 无关。

## SSR 下的渲染与水合限制

服务端没有真实 DOM，`document.querySelector` 不存在，所以 Teleport 在 SSR 阶段不把内容挂到目标容器。Vue 的处理是「声明位置只留占位注释 + 内容单独收集」。

服务端渲染时，声明位置只输出一对空的 `<!--teleport start-->` / `<!--teleport end-->` 注释，Teleport 的内容整体写进 `teleports` 对象，键是 `to` 的值，值自带两端锚点注释：

```javascript
// 服务端产物的真实结构（@vue/server-renderer 3.5.47）
{
  html: '<div class="page"><!--teleport start--><!--teleport end--></div>',
  teleports: {
    '#modal-root': '<!--teleport start anchor--><div class="modal">内容</div><!--teleport anchor-->'
  }
}
```

客户端水合时，Vue 按 `to` 找到容器，把 `teleports` 缓冲区里的内容连同两端注释插进去。这就带来几个硬限制：

| 限制 | 表现 | 原因 |
|---|---|---|
| `to` 必须是可序列化的选择器 | 传元素引用时只告警并丢弃内容，页面静默缺块 | 服务端元素引用为 null，内容无处收集 |
| 目标节点必须在水合时已存在 | 内容被丢弃或报水合不匹配 | 解析不到容器无法移动 |
| 目标不能是条件渲染的 | 首屏闪烁或内容错位 | 水合时目标还不存在 |
| 内容里不能依赖 `window` | 服务端报错 | 渲染阶段没有浏览器环境 |

所以 SSR 场景下，`#modal-root` 这类容器要写在应用挂载点之外的服务端模板里，保证首屏就有；不要用 `v-if` 控制它，也不要把 `to` 绑到一个客户端才创建的元素上。

水合失败的典型现象是：首屏弹窗内容出现在页面底部，随后跳到正确位置，或者控制台报 hydration mismatch。排查时先看目标容器在服务端 HTML 里是否存在，再看 `to` 的选择器是否在客户端能匹配到唯一元素。

## API 速览

| API | 类型 | 说明 |
|---|---|---|
| `to` | `string \| RendererElement` | 目标容器，选择器或真实元素 |
| `disabled` | `boolean` | 为 true 时原地挂载，等价于不使用 Teleport |
| `Teleport` | 内置组件 | 编译为 `createBlock(Teleport, { to }, children)`，子节点用 `createElementVNode` |
| `resolveTarget` | 内部函数 | 字符串走 `querySelector`，元素直接返回 |
| `targetAnchor` | 内部字段 | 目标容器里的空文本锚点，保证插入顺序 |
| `moveTeleport` | 内部函数 | 更新阶段移动节点，移动类型是数字（目标变化 / disabled 翻转 / 重排） |
| `teleports` | SSR 产物字段 | 服务端收集的 `to` 到带锚点注释的 HTML 的映射 |

## Demo 简单示例

一个可关闭、可切换挂载位置的弹窗：

```vue
<!-- components/BaseModal.vue -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'

const props = withDefaults(defineProps<{
  open: boolean
  to?: string
  inline?: boolean
}>(), {
  to: 'body',
  inline: false,
})

const emit = defineEmits<{ (e: 'close'): void }>()

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) emit('close')
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport :to="to" :disabled="inline">
    <div v-if="open" class="mask" @click.self="emit('close')">
      <div class="panel">
        <slot>默认内容</slot>
        <button @click="emit('close')">关闭</button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(0, 0, 0, 0.45);
}
.panel {
  min-width: 240px;
  padding: 20px;
  border-radius: 8px;
  background: #fff;
}
</style>
```

```vue
<!-- App.vue -->
<script setup lang="ts">
import { ref } from 'vue'
import BaseModal from './components/BaseModal.vue'

const open = ref(false)
const inline = ref(false)
</script>

<template>
  <div class="page" @click="() => console.log('page click')">
    <button @click="open = true">打开弹窗</button>
    <label><input type="checkbox" v-model="inline" /> 原地挂载</label>

    <BaseModal :open="open" :inline="inline" @close="open = false">
      确认删除这条记录？
    </BaseModal>
  </div>
</template>
```

点击弹窗内容时，`.page` 上的 `console.log` 不会执行，因为弹窗已经挂到 body 下；但 `@close` 事件照常传到 `App`，因为组件树没变。这个对比就是 Teleport 语义的最好验证。

再看一个渲染函数写法，确认它只是普通组件：

```typescript
import { h, Teleport } from 'vue'

export default {
  props: { open: Boolean },
  setup(props, { slots }) {
    return () => props.open
      ? h(Teleport, { to: 'body' }, [h('div', { class: 'modal' }, slots.default?.())])
      : null
  },
}
```

## 项目难点与解决方案

### 难点一：目标容器不存在导致内容静默消失

**现状**：弹窗组件在某个页面不显示，其他页面正常，控制台只有一条开发环境警告，生产环境完全没有提示。

**原因**：`to` 指向的选择器在当前页面没有匹配元素，`resolveTarget` 返回 null，`mountChildren` 没有容器可挂载。生产环境关闭了警告，问题被完全掩盖。

**解法**：把容器节点放进根模板（`index.html` 或 `App.vue` 的最外层），不要放在某个业务页面里；组件内部对 `to` 做一次存在性校验，开发环境打日志；SSR 场景确保容器出现在服务端 HTML 中。

### 难点二：scoped 样式在 Teleport 后失效

**现状**：弹窗挂到 body 后，原来依赖父容器类名的样式全部失效，或者 scoped 样式的选择器匹配不到。

**原因**：scoped 样式靠给元素加 `data-v-xxx` 属性实现，这一点 Teleport 不影响；但依赖祖先选择器的写法（`.page .modal`）会失效，因为 DOM 结构变了，`.page` 不再是祖先。继承样式（字体、颜色）也会因为挂到 body 而丢失。

**解法**：弹窗样式只依赖自身类名，不写后代选择器；需要继承的变量通过 CSS 自定义属性显式传下去，或者在弹窗根元素上重新声明；必要时用 `:deep()` 处理第三方组件内部样式。

### 难点三：SSR 水合时内容错位或闪烁

**现状**：首屏弹窗内容出现在页面底部，水合后跳到正确位置，或者控制台报 hydration mismatch，弹窗内容直接消失。

**原因**：服务端把内容原地渲染并收集到 `teleports`，客户端水合时需要把 DOM 移到目标容器。如果目标容器在客户端不存在、或者结构与服务端不一致，移动就会失败，Vue 只能丢弃或重建。

**解法**：目标容器写在服务端模板里，保证首屏存在且唯一；`to` 只用静态选择器，不用元素引用；弹窗内容避免在渲染期读 `window`；确实无法保证时，用 `<ClientOnly>`（Nuxt 等元框架提供；纯 Vue 项目需自行用 `onMounted` + `v-if` 或 `<Suspense>` 实现）包一层，让弹窗只在客户端渲染。

## 面试考点精讲

### 题目1：Teleport 的实现原理是什么？为什么 DOM 换了位置但组件关系没变

**【标准答案】**

> Teleport 是一个内置组件，挂载时把子节点的真实 DOM 插到 `to` 解析出的容器里，虚拟 DOM 树与组件树完全不动，所以组件关系不变。

① **目标解析**：`resolveTarget` 判断 `to` 是字符串还是元素，字符串走 `querySelector`，元素直接用；解析结果缓存在 VNode 的 `target` 字段上，更新时比对是否变化。

② **挂载路径分叉**：`disabled` 为 false 时 `mountChildren` 的目标是 `to` 容器，为 true 时是原来的 `container`；两条路径共用同一套 patch 逻辑，只是容器不同。

③ **锚点保序**：挂载后在目标容器末尾插入一个空文本节点作为 `targetAnchor`，后续子节点插在锚点前，多个 Teleport 指向同一容器时各自保持连续。

④ **组件树不变**：Teleport 只影响 `hostInsert` 的目标，不影响 `instance.parent`、`provides` 链与 `emit` 的查找路径。所以 `inject`、`emit`、`ref` 全部按声明位置工作，只有原生 DOM 事件冒泡跟着真实结构走。

**【机制串联】**

模板 `<Teleport to>` → `createBlock(Teleport, { to }, children)` → 挂载时 `resolveTarget` → `mountChildren(children, target)` → 插入 `targetAnchor` → 更新时比对 target，变了就调用 `moveTeleport` 按数字移动类型移动。

**【场景延伸】**

- 弹窗里的按钮要触发父组件方法。答：直接 `emit`，组件树没变；不要用 `$parent` 或 DOM 查找。
- 弹窗里要用上层 `provide` 的主题。答：直接 `inject`，注入链按组件树走，与 DOM 位置无关。

**【追问】**

- `targetAnchor` 有什么用。答：给目标容器一个稳定的插入参照，保证多个 Teleport 的内容顺序不乱，卸载时也能准确定位要移除的节点。
- `to` 从 `#a` 换到 `#b` 时子组件会重新创建吗。答：不会，走移动而不是重新挂载，实例与状态保留，代价是需要重新计算插入位置。

**【易错】** 认为 Teleport 会改变组件的父子关系。它只搬 DOM，`$parent`、`provide/inject`、`emit` 全部按组件树。

### 题目2：Teleport 在 SSR 下有什么限制？水合失败怎么排查

**【标准答案】**

> 服务端没有 DOM，Teleport 在声明位置只输出一对占位注释，内容收集进 `teleports` 映射，客户端水合时按 `to` 搬运，所以 `to` 必须可序列化且目标必须已存在。

① **服务端收集而非搬运**：渲染时声明位置只有 `<!--teleport start--><!--teleport end-->` 一对空注释，内容整体写入 `ctx.teleports[to]`，值自带 `<!--teleport start anchor-->` 与 `<!--teleport anchor-->`；最终 HTML 里看不到内容本体。

② **`to` 必须是选择器字符串**：元素引用在服务端为 null，实测只打一条 `Teleport is missing target prop` 警告并把内容整段丢弃，不会抛错。动态拼接的选择器也要保证服务端与客户端算出同一个值。

③ **目标必须在水合时存在**：客户端要把收集到的内容移到目标容器，容器不存在就无处可放，表现为内容丢失或水合不匹配警告。容器要写在服务端模板里，不能用 `v-if` 控制。

④ **内容不能依赖浏览器 API**：服务端渲染阶段执行组件代码，读 `window`、`document`、`localStorage` 会直接报错，这类逻辑要放进 `onMounted`。

**【机制串联】**

服务端 render → 声明位置输出 start/end 空注释、内容写入 `teleports` → 返回 `{ html, teleports }` → 客户端 hydrate → 按 `to` 找容器 → 把缓冲区内容移入 → 结构不一致则报 mismatch。

**【场景延伸】**

- 弹窗只在客户端需要，首屏不需要。答：用客户端专属组件包裹，服务端输出占位注释，客户端挂载后再渲染 Teleport，避免水合搬运。
- 多页应用每个页面有自己的容器。答：容器统一放在根模板里，用固定 id，避免页面切换时容器被销毁重建。

**【追问】**

- 为什么水合时报 mismatch 而不是直接报错。答：水合是「复用服务端 HTML」的过程，结构对不上时 Vue 会选择重建或警告，不中断整个应用。
- SSR 下 `disabled` 还有意义吗。答：有，但服务端只影响收集行为，真正的挂载位置由客户端水合决定，跨端一致性要靠两端配置相同。

**【易错】** 以为 Teleport 在服务端也会把内容移到目标位置。服务端只做收集，搬运发生在客户端水合阶段。

### 题目3：多个 Teleport 挂到同一个容器，顺序怎么保证？disabled 切换时发生了什么

**【标准答案】**

> 顺序靠每个 Teleport 在目标容器里的锚点保证，按挂载先后追加；`disabled` 切换只移动 DOM 节点，实例与状态保留，没有生命周期开销。

① **锚点机制**：每个 Teleport 挂载时在目标容器末尾插入一个空文本节点 `targetAnchor`，自己的子节点插在锚点之前。多个 Teleport 各自持有锚点，内容块互不穿插。

② **顺序等于挂载顺序**：先挂载的块在前，后挂载的在后。`v-if` 延迟渲染会改变顺序，所以层级控制不能依赖它，要用 `z-index` 显式声明。

③ **disabled 切换走两条路径**：为 true 时子节点挂到原 `container`，为 false 时挂到 `to` 容器。切换时更新分支调用 `moveTeleport`，把锚点之间的节点整体插到新容器，组件实例不重建。

④ **状态保留**：实例不重建，内部 `ref`、表单输入、滚动位置全部保留；代价是一次跨容器移动加锚点重定位，不触发 `onMounted`、`onUnmounted`，也不必把状态提到父组件。

**【机制串联】**

挂载 → `resolveTarget` → `mountChildren(target)` → `insert(targetAnchor, target)`。切换 `disabled` → `moveTeleport` 把锚点间的节点整体移到新容器 → 重定位锚点。

**【场景延伸】**

- 两个弹窗同时打开，需要控制谁在上面。答：用 `z-index` 或统一的层级管理器分配序号，不要依赖 Teleport 的挂载顺序。
- 移动端希望弹窗在文档流内。答：用 `disabled` 配合媒体查询切换即可，组件内部状态不需要提到父组件，切换不会重建实例。

**【追问】**

- 同一目标下 Teleport 卸载时怎么清理。答：按 `targetAnchor` 定位并移除自己的子节点与锚点，不会影响其他 Teleport 的内容。
- `disabled` 为 true 时还有 Teleport 的开销吗。答：仍走 Teleport 组件的 patch 逻辑，只是容器换成原位置，比完全不使用略多一层，但可以忽略。

**【易错】** 认为 `disabled` 切换会卸载并重建子树。它只是把节点从一处移到另一处，实例与状态都在，不触发卸载与重新挂载。

## 参考文档

- Vue 3 官方文档，Teleport：https://cn.vuejs.org/guide/built-ins/teleport.html
- Vue 3 API 参考，Teleport：https://cn.vuejs.org/api/built-in-components.html#teleport
- Vue 3 官方文档，服务端渲染与 Teleport：https://cn.vuejs.org/guide/scaling-up/ssr.html
- Vue 3 源码，`Teleport.ts`：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/components/Teleport.ts
- Vue 3 源码，服务端 Teleport 渲染：https://github.com/vuejs/core/blob/main/packages/server-renderer/src/renderer.ts
- MDN，层叠上下文：https://developer.mozilla.org/zh-CN/docs/Web/CSS/CSS_positioned_layout/Understanding_z-index/Stacking_context

## 总结

Teleport 的本质是一次 DOM 层的搬运：挂载时把子节点插到 `to` 解析出的容器，虚拟 DOM 与组件树不动。

`to` 支持选择器与元素两种形态，字符串走 `querySelector`，解析失败则内容无处可挂。`disabled` 在「原地」与「目标」两条路径间切换，切换只移动 DOM 节点，实例与状态保留、不触发生命周期。多个 Teleport 共享容器时靠 `targetAnchor` 保持各自连续，顺序即挂载顺序。

它改变的只有原生 DOM 事件冒泡与样式继承，组件事件、依赖注入、ref 全部按声明位置工作。SSR 下它退化成「占位注释加单独收集」，`to` 必须可序列化、目标必须在水合时存在，这两条是排查水合问题的起点。

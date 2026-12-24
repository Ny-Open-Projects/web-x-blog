# 深入前端: Vue3-自定义指令的生命周期与绑定时机

> 自定义指令不是「写在模板里的函数」，而是挂在 VNode 上、由渲染器在固定节点回调的一组钩子。本文按 patch 的推进顺序拆开 `created`、`beforeMount`、`mounted`、`updated`、`unmounted` 的触发点，讲清什么时候能拿到真实 DOM、什么时候拿不到，以及为什么指令改过的样式会被下一次 diff 冲掉。

## 纲要

- 指令与组件的分工：为什么要有指令
- 三种注册形态与命名解析规则
- 七个钩子的调用顺序与 patch 阶段对照
- `binding` 对象的六个字段
- 绑定时机：`beforeMount` 与 `mounted` 的真实差别
- 指令用在组件上时 `el` 是谁
- `updated` 的触发条件与被 diff 覆盖的现场
- 副作用清理与 `AbortController` 写法
- 动态参数、修饰符与编译产物
- 服务端渲染下的指令边界
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 指令与组件的分工：为什么要有指令

组件解决的是「一块界面怎么组织」，指令解决的是「一个元素在某个时刻要做什么」。两者不在一个层级上：组件会进入组件树，有自己的实例、 props、插槽、生命周期；指令不进组件树，它只挂在某个元素的 VNode 上，跟着这个元素的挂载、更新、卸载走。

有两个典型例子。第一个是自动聚焦：

```html
<input autofocus />
```

原生 `autofocus` 只在页面初次加载时生效，路由切换后新渲染出来的输入框不会再聚焦。换成指令就能把这段逻辑复用：

```html
<input v-focus />
```

第二个是让一个盒子可以拖动、让另一个区域可以接收拖放。原生写法要在每个组件里重复写 `draggable` 属性、`dragstart` 里塞数据、`dragover` 里阻止默认行为、`drop` 里取数据，四段逻辑分散在三个回调里。指令把这些收进一个文件，模板里只剩 `v-draggable` 与 `v-droppable`。

这就是指令作为切面的意义：指令与组件平行，不侵入组件的结构，只在需要的地方横切一刀。判断该不该用指令，看三条：逻辑是否只依赖 DOM、是否与具体组件的状态无关、是否需要在多个组件重复。三条都成立，指令比 composable 更合适，因为 composable 仍然要在 `setup` 里调用并把 ref 绑到元素上，指令把这层胶水也省了。

## 三种注册形态与命名解析规则

| 形态 | 写法 | 作用域 | 适用 |
|---|---|---|---|
| 全局 | `app.directive('focus', focusDirective)` | 整个应用 | 权限、埋点、懒加载这类基础设施 |
| 组件选项 | `directives: { focus: focusDirective }` | 当前组件 | 选项式 API 或局部复用 |
| `script setup` 变量 | `const vFocus = { ... }` | 当前组件 | 组合式 API 的主流写法 |

第三种依赖命名约定：`<script setup>` 中以小写 `v` 开头的驼峰变量会被识别为指令，`vFocus` 对应模板里的 `v-focus`，`vMyColor` 对应 `v-my-color`。这个约定只对 `script setup` 生效，普通 `setup()` 返回的对象不会做这层映射，必须走 `directives` 选项。

注册名不带 `v-` 前缀。`app.directive('v-focus', ...)` 是错的，模板里写 `v-v-focus` 才能匹配上，这是新手最常见的注册错误。

一个指令文件的最小形态就是一个对象：

```typescript
import type { Directive } from 'vue'

export const vFocus: Directive<HTMLInputElement, boolean> = {
  mounted(el, binding) {
    if (binding.value === false) return
    el.focus()
  },
}
```

`Directive` 的两个泛型分别是元素类型和绑定值类型。写成 `Directive<HTMLInputElement, boolean>` 之后，模板里 `v-focus="false"` 会有类型提示，`el.focus()` 也不会报错。常见错误写法是把 `el` 标成 `HTMLElement` 就调 `focus()`，在 TypeScript 下会报属性不存在，正确做法是把泛型收到 `HTMLInputElement`。

## 七个钩子的调用顺序与 patch 阶段对照

Vue 3 的指令钩子有七个，名字与组件的生命周期钩子刻意区分开，避免混淆：

| 钩子 | 触发时机 | 此时 DOM 状态 |
|---|---|---|
| `created` | 元素的 attribute 与事件监听器应用之前 | 元素已创建，未插入文档 |
| `beforeMount` | 元素插入父节点之前 | 元素在内存里，未进文档 |
| `mounted` | 元素插入父节点之后 | 已进文档，可测尺寸 |
| `beforeUpdate` | 包含该元素的组件更新之前 | 还是旧 DOM |
| `updated` | 组件及其子节点更新完成之后 | 新 DOM 已生效 |
| `beforeUnmount` | 卸载该元素之前 | 仍在文档中 |
| `unmounted` | 元素被移除之后 | 已脱离文档 |

这张表要和渲染器的 patch 流程对上，否则记不住。挂载一个元素时，`mountElement` 依次做这些事：创建 DOM、递归挂载子节点、调用 `created`、应用 `props` 与事件、`beforeMount`、插入父容器、把 `mounted` 推进 post 队列。所以 `created` 里元素已建好但属性还没应用，拿不到布局信息；`beforeMount` 比 `created` 更晚一点，属性已经装配完毕，仍然没进文档。

```mermaid
flowchart TD
  A[mountElement 创建元素] --> B[递归挂载子节点]
  B --> C[created 钩子]
  C --> D[应用 props 与事件监听]
  D --> E[beforeMount 钩子]
  E --> F[hostInsert 插入父容器]
  F --> G[post 队列]
  G --> H[mounted 钩子]
  H --> I{组件是否更新}
  I -->|是| J[beforeUpdate 钩子]
  J --> K[patch 子树]
  K --> L[updated 钩子]
  I -->|否| M{是否卸载}
  M -->|是| N[beforeUnmount 钩子]
  N --> O[从文档移除]
  O --> P[unmounted 钩子]
```

关键点在 `mounted` 走的是 post 队列。渲染器不会在插入 DOM 的同一帧立刻调用它，而是塞进 `queuePostRenderEffect`，等整个 patch 结束、微任务 flush 时统一执行。这个设计与组件的 `mounted` 一致，好处是同一次更新里所有 DOM 操作集中处理，避免布局抖动；代价是 `mounted` 里的代码不会阻塞渲染。

`beforeUpdate` 与 `updated` 的配对也有个容易忽略的细节：它们只在「包含该元素的组件重新渲染」时触发。指令的值来自父组件的响应式数据，父组件更新，钩子才会来；如果指令的值是一个普通变量，或者变化的数据不在这个组件的渲染依赖里，`updated` 不会触发。

## binding 对象的六个字段

每个钩子收到的第二个参数是 `binding`，结构固定：

| 字段 | 含义 | 示例 |
|---|---|---|
| `value` | 指令的绑定值 | `v-color="'red'"` 得到 `'red'` |
| `oldValue` | 上一次的值，仅在 `beforeUpdate` 与 `updated` 有 | 上一次的颜色 |
| `arg` | 冒号后的参数 | `v-color:background` 得到 `background` |
| `modifiers` | 修饰符对象 | `v-color.light` 得到 `{ light: true }` |
| `instance` | 使用该指令的组件实例 | 可读 `instance.$props` |
| `dir` | 指令定义对象本身 | 可访问自定义字段 |

第三个参数是当前 VNode，第四个是上一个 VNode。Vue 3 把这两个补上，是为了让指令能读到 VNode 上的 `props`、`key`、`children`，做更细的判断。多数场景用不到，但写通用指令时有用，比如判断元素是不是被 `<Transition>` 包裹。

`oldValue` 只在更新阶段有值，`mounted` 里它是 `undefined`。想比较新旧值决定是否执行，必须写成：

```typescript
updated(el, binding) {
  if (binding.value === binding.oldValue) return
  apply(el, binding.value)
}
```

漏掉这个判断，父组件每次重渲染都会重放一遍指令逻辑，滚动监听会被重复绑定，动画会被重置。

## 绑定时机：beforeMount 与 mounted 的真实差别

这两个钩子的差别只有一件事：元素在不在文档里。但在实际项目里，这一件事决定了大量代码写在哪儿。

需要 `getBoundingClientRect()`、`offsetWidth`、`scrollHeight` 的逻辑必须放 `mounted`。元素没进文档时，浏览器不做布局计算，这些值全是 0。前面那个自动聚焦的例子放在 `mounted` 也是同样原因：`el.focus()` 对游离节点无效，浏览器会把焦点丢掉。

只改属性、改样式的逻辑可以放 `created`，但要避开 VNode props 里已经声明的键：`created` 在 props 应用之前，写在 `el` 上的值会被随后的 `patchProp` 覆盖。给元素打标记、设置 `data-*`、加初始 class 这类 VNode 不管的键才适合放这里，早一点执行能减少一次可见的样式跳变。

`mounted` 与组件 `onMounted` 的先后也值得记住。指令的 `mounted` 与父组件的 `onMounted` 都在 post 队列里，但指令的先入队：子元素挂载时就把指令钩子推进去了，父组件要等整个子树挂完才推自己的 `mounted`。所以执行顺序是子组件的 `mounted`、元素指令的 `mounted`、父组件的 `mounted`。在父组件的 `onMounted` 里读指令加工过的 DOM，读到的是加工后的结果，这一点可以放心依赖。

反过来，在指令的 `mounted` 里读父组件通过 `ref` 暴露的方法并不可靠。此时父组件的 `setup` 已经执行完，`expose` 的对象已存在，但父组件的 `onMounted` 还没跑，依赖初始化的字段可能还是空的。

## 指令用在组件上时 el 是谁

把指令写在一个组件标签上：

```html
<MyInput v-focus />
```

此时钩子收到的 `el` 不是组件实例，而是组件根节点的 DOM 元素。指令不进入组件内部，也不参与组件的 `setup`。想在指令里访问组件的数据，只能通过 `binding.instance`，拿到的是使用指令的那个父组件实例，不是被标记的子组件实例。

这里有个硬限制：组件必须是单根。Vue 3 支持多根片段，多根组件的根不是单个元素，渲染器找不到可以挂指令的节点，控制台会给出警告，指令的钩子不会执行。这不是 bug，是指令模型决定的：指令依附于元素，没有元素就没有依附对象。

同样的原因，指令写在 `<Teleport>`、`<Suspense>`、`<Transition>` 这些内置组件上时，`el` 的语义要单独确认。写在 `<Transition>` 包裹的元素上没问题，写在 `<Transition>` 组件标签上，`el` 是过渡结束后的根元素，`beforeMount` 阶段可能还拿不到。

想在指令里和子组件通信，正确做法是让子组件通过 `emits` 或 `expose` 暴露能力，指令只负责 DOM 层的事。硬把业务逻辑塞进指令，最后会变成「指令里调 store、store 里再改指令依赖的值」的循环。

## updated 的触发条件与被 diff 覆盖的现场

指令里最常见的一个坑：`mounted` 里改了元素的 `style`，运行一段时间后发现样式没了。

原因在 patch 的比对逻辑。元素 VNode 的 `class`、`style`、`props` 由渲染器统一管理，更新时会拿新旧 VNode 的 `props` 做 diff，把结果写回真实 DOM。只有当该元素自身带动态 `style`（或 `FULL_PROPS`、或 `style` 走 `cssText` 路径）时，更新才会重放 `patchStyle` / `patchProp` 的赋值，把指令写进去的值覆盖回 VNode 记录的值；元素没有动态 style/props 时 `patchElement` 根本不会碰 style，指令写入的值会保留。

两种解法。第一种是让指令改的东西不归 VNode 管，比如操作 `el.dataset`、挂自定义属性、改 `scrollTop`，这些不在 `props` 比对范围里。第二种是把改样式这件事放进 `updated`，每次更新后重放一遍。重放有成本，所以更彻底的做法是让指令通过 CSS 变量表达：

```typescript
mounted(el, binding) {
  el.style.setProperty('--brand-color', binding.value)
},
updated(el, binding) {
  el.style.setProperty('--brand-color', binding.value)
}
```

CSS 变量挂在 `style` 上同样会被 diff 影响，但它只影响声明了 `var(--brand-color)` 的规则，不会和渲染器的 `color` 赋值互相覆盖。这是把「指令负责注入变量、样式表负责消费」的分工做清楚。

另一个隐藏条件是 `v-once` 与静态提升。带指令的 VNode 不会被提升：它要经 `withDirectives` 包裹并标上 `NEED_PATCH`，但元素的静态 props 对象照样会被提升（产物里仍会出现 `const _hoisted_1 = { class: "x" }`），这与组件实例绑定无关——`binding.instance` 只是使用处的渲染上下文，不是提升的障碍。但如果父组件本身因为 `v-once` 不再更新，`updated` 自然不会来，指令也就停在第一次的状态。

## 副作用清理与 AbortController 写法

指令里加的监听器、定时器、`ResizeObserver`，都必须在 `unmounted` 里清掉。清理放 `beforeUnmount` 也能执行，但那时元素还在文档里，移除监听会让最后一段交互失效；`unmounted` 是元素已经脱离文档，清理正合适。

拖放例子如果用 `addEventListener` 而不清理，组件卸载后监听器仍挂在被移除的节点上。节点本身会被垃圾回收，监听器跟着走，看起来不漏；真正的泄漏发生在监听目标是 `window`、`document` 或长期存在的父容器时，回调闭包持有组件作用域，整个组件实例都释放不掉。

推荐用 `AbortController` 统一收口，配合 `WeakMap` 存 controller，避免往元素上挂私有属性：

```typescript
const controllers = new WeakMap<HTMLElement, AbortController>()

export const vDroppable: Directive<HTMLElement, (id: string) => void> = {
  mounted(el, binding) {
    const ac = new AbortController()
    controllers.set(el, ac)

    const onDragOver = (e: DragEvent) => e.preventDefault()
    const onDrop = (e: DragEvent) => {
      e.preventDefault()
      const id = e.dataTransfer?.getData('text/plain')
      if (id) binding.value?.(id)
    }

    el.addEventListener('dragover', onDragOver, { signal: ac.signal })
    el.addEventListener('drop', onDrop, { signal: ac.signal })
  },
  unmounted(el) {
    controllers.get(el)?.abort()
    controllers.delete(el)
  },
}
```

`WeakMap` 的键是元素，元素被回收时条目自动消失，不需要额外清理。`AbortController` 一次 `abort()` 移除所有带同一个 `signal` 的监听，比逐个 `removeEventListener` 更不容易漏。

还要注意 `KeepAlive` 的场景。被缓存的组件失活时走的是 `deactivated`，不是卸载，指令的 `unmounted` 不会触发，监听器仍然活着。如果指令依赖「页面上只有一个活跃实例」，要在 `deactivated` 对应的组件钩子里通知指令停手，或者把监听目标从 `document` 改成组件根元素。

## 动态参数、修饰符与编译产物

指令的参数可以是动态的：

```html
<button v-track:[eventName]="payload">提交</button>
```

`eventName` 是响应式值时，参数变化会触发组件重渲染，指令的 `updated` 收到新的 `binding.arg`。动态参数必须是合法表达式，写成 `v-track:[evt]` 而 `evt` 未定义，编译期不会报错，运行时 `arg` 是 `undefined`。

修饰符会原样收进 `binding.modifiers`：

```html
<div v-drag.lock.axis="'x'"></div>
```

得到 `{ lock: true, axis: true }`。修饰符只是语法糖，指令内部自己解释，框架不做任何预设。

编译产物能解释「为什么指令必须依附元素」：

```javascript
import {
  withDirectives as _withDirectives,
  createElementVNode as _createElementVNode,
  resolveDirective as _resolveDirective,
} from 'vue'

const _directive_focus = _resolveDirective('focus')

_withDirectives(
  _createElementVNode('input', { class: 'field' }, null, 512),
  [[_directive_focus]]
)
```

`withDirectives` 把指令数组挂到 VNode 的 `dirs` 字段上，同时给 VNode 打上需要 patch 的标记。渲染器在挂载、更新、卸载三个入口检查 `dirs` 是否存在，存在就调用 `invokeDirectiveHook`，由它遍历数组、拼出 `binding` 对象、按名字调用钩子。指令数组的每一项是 `[dir, value, arg, modifiers]` 四元组，这也是为什么 `binding` 里能同时拿到值、参数和修饰符。

## 服务端渲染下的指令边界

SSR 阶段没有真实 DOM，指令的七个钩子一个都不会执行。服务端只认 `getSSRProps`：

```typescript
export const vFocus: Directive<HTMLInputElement> = {
  getSSRProps(binding) {
    return binding.value === false ? {} : { autofocus: '' }
  },
  mounted(el) {
    el.focus()
  },
}
```

`getSSRProps` 返回的对象会被合并进服务端渲染出的 HTML 属性。这个能力很窄：只能加属性，不能操作元素，也不能读布局。所以带测量的指令在水合前一律处于「未生效」状态，首屏会出现一次可见的样式跳变，需要在 CSS 里给一个合理的初始态，避免布局抖动。

这也是自定义指令与 composable 的分水岭。纯逻辑的复用，比如「监听窗口尺寸」，写成 composable 能在 SSR 下安全地跳过；写成指令就必须处理两套环境，成本更高。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `Directive` | `Directive<El, Value>` | 指令类型，两个泛型约束元素与绑定值 |
| `app.directive` | `(name: string, dir: Directive) => app` | 全局注册，名字不带 `v-` |
| `withDirectives` | `(vnode, dirs: DirectiveArguments) => vnode` | 编译器生成，把指令挂到 VNode |
| `resolveDirective` | `(name: string) => Directive \| undefined` | 按名字解析已注册指令 |
| `invokeDirectiveHook` | `(vnode, prevVnode, instance, name) => void` | 渲染器内部，按钩子名派发 |
| `binding.value` | `unknown` | 指令绑定值 |
| `binding.oldValue` | `unknown` | 上一次绑定值，仅更新阶段有 |
| `binding.arg` | `string \| undefined` | 冒号后的参数 |
| `binding.modifiers` | `Record<string, boolean>` | 修饰符集合 |
| `binding.instance` | `ComponentInternalInstance \| null` | 使用指令的组件实例 |
| `getSSRProps` | `(binding, vnode) => Record<string, unknown>` | SSR 阶段唯一的钩子 |

## Demo 简单示例

先验证钩子的真实顺序。给同一个元素同时加组件生命周期日志与指令日志：

```vue
<script setup lang="ts">
import { onBeforeMount, onMounted, onUnmounted, ref } from 'vue'

const show = ref(true)

const vLog: Directive<HTMLElement> = {
  created(el) {
    console.log('directive created', el.isConnected)
  },
  beforeMount(el) {
    console.log('directive beforeMount', el.isConnected, el.offsetWidth)
  },
  mounted(el) {
    console.log('directive mounted', el.isConnected, el.offsetWidth)
  },
  beforeUnmount(el) {
    console.log('directive beforeUnmount', el.isConnected)
  },
  unmounted(el) {
    console.log('directive unmounted', el.isConnected)
  },
}

onBeforeMount(() => console.log('component beforeMount'))
onMounted(() => console.log('component mounted'))
onUnmounted(() => console.log('component unmounted'))
</script>

<template>
  <div v-if="show" v-log class="box">box</div>
  <button @click="show = !show">toggle</button>
</template>
```

输出会呈现三条确定的事实：`created` 与 `beforeMount` 阶段 `el.isConnected` 是 `false`，`offsetWidth` 是 0；`mounted` 阶段两者都正常；`unmounted` 阶段 `isConnected` 回到 `false`。把这三点记住，就不会再把测量逻辑提前到 `beforeMount`。

第二个例子是完整的拖放，用 `v-draggable` 与 `v-droppable` 组合：

```typescript
// directives/vDraggable.ts
import type { Directive } from 'vue'

export const vDraggable: Directive<HTMLElement> = {
  mounted(el) {
    el.draggable = true
    el.style.cursor = 'grab'
    el.addEventListener('dragstart', (e) => {
      el.style.opacity = '0.5'
      e.dataTransfer?.setData('text/plain', el.id)
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy'
    })
    el.addEventListener('dragend', () => {
      el.style.opacity = '1'
    })
  },
}
```

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { vDraggable } from './directives/vDraggable'
import { vDroppable } from './directives/vDroppable'

const items = ref<string[]>([])
const draggingId = ref('')

function onDrop(id: string) {
  if (!id || items.value.includes(id)) return
  items.value.push(id)
}
</script>

<template>
  <div class="palette">
    <div id="block-a" v-draggable class="block">区块 A</div>
    <div id="block-b" v-draggable class="block">区块 B</div>
  </div>

  <div v-droppable="onDrop" class="drop-zone">
    <span v-for="id in items" :key="id">{{ id }}</span>
  </div>
</template>
```

`v-droppable` 的 `binding.value` 是一个函数，`drop` 事件触发时把 `dataTransfer` 里的 id 交给它。指令只管 DOM 层的数据搬运，落库、去重、排序这些业务判断留在组件里，这条边界划清了，指令才能被别的页面复用。

## 项目难点与解决方案

### 难点一：指令里测尺寸拿到 0

**现状**：`v-resize` 指令在 `mounted` 里读 `el.clientWidth` 做初始布局，线上偶发宽度为 0，图表渲染成一条线。刷新页面有时正常，从别的路由切回来必现。

**原因**：`mounted` 只能保证元素已插入文档，不保证它已经参与布局。祖先节点 `display: none`（常见于抽屉、标签页的非激活面板）时，元素在文档里但盒子尺寸为 0；`<Transition>` 的入场动画期间，元素有尺寸但还在起始状态，读到的是动画前的值。

**解法**：初始测量放 `requestAnimationFrame` 或 `nextTick` 之后，并做一次零值兜底：尺寸为 0 时不渲染图表，改用 `ResizeObserver` 等第一次非零尺寸再初始化。`ResizeObserver` 同时解决后续容器变化的问题，比监听 `window.resize` 精确，也不会漏掉父容器内部的布局变化。

### 难点二：指令内监听器泄漏与 KeepAlive 失活

**现状**：列表页滚到底部触发加载，来回切五次路由后，一次滚动发了五倍的请求。加日志发现同一个 `scroll` 事件上有五个回调。

**原因**：指令在 `mounted` 里给 `window` 加了 `scroll` 监听，`unmounted` 里没有移除。组件卸载后节点被回收，但 `window` 是长期对象，回调闭包持有组件作用域，监听器与组件实例一起泄漏。若页面被 `KeepAlive` 缓存，走的是 `deactivated`，`unmounted` 根本不触发，泄漏更快。

**解法**：用 `AbortController` 加 `WeakMap` 统一清理，`unmounted` 里 `abort()`。涉及 `KeepAlive` 的页面，把监听目标从 `window` 换成组件根元素，或者在 `onDeactivated` 里通知指令挂起，`onActivated` 里恢复。团队规范里加一条：指令文件必须成对出现 `mounted` 与 `unmounted`，代码评审时对没有 `unmounted` 的指令直接打回。

### 难点三：指令改的样式被下一次 diff 覆盖

**现状**：`v-theme` 指令在 `mounted` 里把按钮背景改成主题色，点击触发父组件重渲染后颜色变回默认值，再点又恢复，来回闪。

**原因**：元素的 `class` 与 `style` 归渲染器管理。指令直接写 `el.style.background`，没有同步到 VNode 的 `props.style`；当元素带动态 `style` 或动态 props 时，父组件更新会走 `patchStyle` 用新 VNode 的 `style` 覆盖真实 DOM，指令写入的值被抹掉。如果元素没有任何动态 style/props，`patchElement` 不会碰这一项，指令写入的值就能留住。这只是「看起来生效过一次」，不是真生效。

**解法**：优先改成 CSS 变量注入，指令只写 `--xxx`，样式表消费变量，避免与 `patchStyle` 抢同一个属性。必须直接改样式时，把写入逻辑抽成 `apply(el, value)`，在 `mounted` 与 `updated` 里都调用，并在 `updated` 里用 `binding.value === binding.oldValue` 短路，防止无意义重放。

## 面试考点精讲

### 题目1：自定义指令有哪些钩子？`beforeMount` 与 `mounted` 的本质区别是什么

**【标准答案】**
> 指令有七个钩子，按执行顺序是 `created`、`beforeMount`、`mounted`、`beforeUpdate`、`updated`、`beforeUnmount`、`unmounted`。`beforeMount` 与 `mounted` 的唯一分界是元素有没有插入文档，因此只有 `mounted` 之后才能做布局测量。

① **钩子与 patch 阶段一一对应**：`created` 在元素创建、`props` 应用之前调用，此时可以改属性但读不到布局；`beforeMount` 在插入父容器之前调用，元素已装配完整但仍在内存里；`mounted` 由 `queuePostRenderEffect` 推进 post 队列，在整棵子树 patch 完成后执行，元素已在文档中。

② **测量必须放 `mounted`**：元素未插入文档时浏览器不做布局，`offsetWidth`、`getBoundingClientRect()` 全部返回 0，`el.focus()` 对游离节点也无效。需要读尺寸、读滚动位置、调 `focus()` 的逻辑一律放 `mounted`，放 `beforeMount` 是最常见的时序错误。

③ **更新阶段是成对的**：`beforeUpdate` 在组件重新渲染之前调用，`updated` 在组件及其子节点更新完成后调用。两者只在「包含该元素的组件重新渲染」时触发，指令值不变但组件因其他数据重渲染，钩子照样会来，所以要在 `updated` 里比较 `binding.value` 与 `binding.oldValue` 做短路。

④ **卸载阶段用 `beforeUnmount` 还是 `unmounted` 取决于要不要碰 DOM**：`beforeUnmount` 时元素还在文档里，适合做「移除前最后一次读取」；`unmounted` 时元素已脱离文档，适合做监听器、定时器、观察者的清理。把清理放 `beforeUnmount` 会让最后一段交互失效，放 `unmounted` 才是标准做法。

**【场景延伸】**
- 指令要读取元素尺寸做图表初始化。答：放 `mounted`，并用 `ResizeObserver` 等第一次非零尺寸再初始化，避免祖先 `display: none` 时拿到 0。
- 指令要给元素加初始 class 防止样式跳变。答：放 `created` 更早，此时样式还没绘制，改 `classList` 不会产生可见闪烁，且不影响后续 `mounted` 的测量。

**【追问】**
- 指令的 `mounted` 和父组件的 `onMounted` 谁先执行？答：指令的先执行，两者同在 post 队列，子元素挂载时就把指令钩子入队，父组件要等整个子树挂完才入队自己的 `mounted`。
- 为什么 `mounted` 不直接在插入 DOM 后同步调用？答：渲染器把挂载阶段的钩子统一收进 post 队列，等整次 patch 结束再 flush，避免每个元素插入都触发一次布局，也保证同一次更新里的 DOM 读取看到一致的最终状态。

**【易错】** 把 `mounted` 当成「元素可用」的唯一时点，忽略 `display: none` 与过渡动画，测量拿到 0 却去排查指令注册。

### 题目2：指令写在组件上时 `el` 是什么？多根组件为什么失效

**【标准答案】**
> 指令挂在组件标签上时，`el` 是组件根节点的 DOM 元素，不是组件实例。组件必须是单根，多根片段没有唯一元素可挂，指令钩子不会执行，控制台给出警告。

① **指令依附元素，不进入组件树**：指令不会被组件内部感知，不参与 `setup`，也拿不到子组件的 `props` 与 `emit`。它只是渲染器在 patch 这个元素时顺带调用的一组回调，作用域止于 DOM。

② **单根约束来自 VNode 结构**：多根组件的返回值是 Fragment，Fragment 没有对应的真实元素，`el` 无从谈起。渲染器在 `withDirectives` 之后找不到挂载点，只能跳过并告警。想让指令生效，要么把组件改成单根，要么把指令下沉到组件内部的某个元素上。

③ **访问组件数据走 `binding.instance`，但那是父组件**：`binding.instance` 是使用指令的组件实例，不是被标记的子组件。想读子组件内部状态，必须让子组件 `defineExpose` 暴露方法，再由父组件通过模板 ref 转交，指令本身不做跨层通信。

④ **不要用指令替代组件逻辑**：把请求、状态变更写进指令，会让数据流从「props 下行、事件上行」变成「指令直接改外部状态」，调试时找不到触发源。指令应该只做 DOM 层的增强，业务判断留在组件里，这条边界是取舍的关键。

**【场景延伸】**
- 设计一个 `v-permission` 指令控制按钮显隐。答：可以在 `mounted` 里根据权限移除元素或设 `display: none`，但更稳的是用 `v-if` 配合权限函数，避免元素先渲染再移除造成的闪烁与可访问性问题。
- 指令要给第三方组件加点击外部关闭。答：把指令写在第三方组件外层包裹的 `div` 上，用 `composedPath()` 判断点击是否落在内部，不要直接写在多根组件上。

**【追问】**
- 多根组件上写指令会报什么？答：开发环境警告运行时指令用在非元素根节点的组件上、指令不会按预期工作，生产环境静默跳过，钩子一次都不执行。
- 组件上的指令在 `beforeUpdate` 时 `el` 会变吗？答：组件根元素被替换时 `el` 会指向新元素，但钩子参数里的 `el` 是调用时传入的当前值，缓存旧 `el` 会操作到已脱离文档的节点。

**【易错】** 以为指令能拿到子组件实例，用 `el.__vueParentComponent` 之类的私有字段去读状态，升级即失效。

### 题目3：函数简写与对象写法有什么区别？指令里的副作用怎么清理

**【标准答案】**
> 函数简写等价于只实现 `mounted` 与 `updated` 两个钩子，参数是 `el` 与 `binding`。其余五个钩子必须用对象写法。副作用清理统一放 `unmounted`，推荐用 `AbortController` 配合 `WeakMap` 收口。

① **简写只覆盖两个时机**：写成 `const vFocus = (el, binding) => {}`，编译后等价于 `{ mounted, updated }`，`created`、`beforeMount`、`beforeUnmount`、`unmounted` 全部缺失。需要清理监听的指令不能用简写，否则监听器永远留在目标上。

② **清理放 `unmounted` 而不是 `beforeUnmount`**：`beforeUnmount` 时元素还在文档里，提前移除监听会让元素在消失前的最后一次交互失效；`unmounted` 时元素已移除，清理不影响任何行为。定时器、`IntersectionObserver`、`ResizeObserver` 同理。

③ **`AbortController` 比逐个移除可靠**：所有监听共用同一个 `signal`，一次 `abort()` 全部解绑，不会因为回调函数引用不一致而漏删。`WeakMap` 以元素为键存 controller，元素被回收时条目自动释放，也不需要往 DOM 上挂私有属性。

④ **`KeepAlive` 场景要额外处理**：被缓存组件失活走 `deactivated`，不走卸载，`unmounted` 不触发。监听目标是 `window` 或 `document` 时，必须在组件 `onDeactivated` 里通知指令挂起，否则缓存十个页面就有十份监听。

**【场景延伸】**
- 指令里起了 `setInterval` 做轮询。答：`mounted` 里存下 timer id，`unmounted` 里 `clearInterval`，同时监听 `document.visibilitychange` 在页面隐藏时暂停，避免后台空转。
- 指令要给元素加 `ResizeObserver`。答：`mounted` 里创建并 `observe(el)`，`unmounted` 里 `disconnect()`，不要只 `unobserve`，否则观察器实例本身仍持有回调闭包。

**【追问】**
- 简写形式能拿到 `oldValue` 吗？答：能，第二个参数仍是完整 `binding`，`updated` 阶段 `oldValue` 有值，但简写无法区分当前是 `mounted` 还是 `updated`，需要区分时只能改对象写法。
- 指令里的异步回调在组件卸载后返回怎么办？答：在 `unmounted` 里把 controller `abort()` 或置一个 `disposed` 标志，回调进入后先判断标志再操作 `el`，否则会操作已脱离文档的节点。

**【易错】** 用函数简写实现带监听的指令，`mounted` 加了 `scroll` 监听却没有 `unmounted`，误以为简写会自动清理。

## 参考文档

- Vue 3 官方文档，自定义指令：https://cn.vuejs.org/guide/reusability/custom-directives.html
- Vue 3 API 参考，app.directive：https://cn.vuejs.org/api/application.html#app-directive
- Vue 3 API 参考，选项式 API 的 directives：https://cn.vuejs.org/api/options-misc.html#directives
- Vue 3 源码，指令定义与钩子派发：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/directives.ts
- Vue 3 源码，渲染器中的 mountElement 与 patch：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/renderer.ts
- MDN，HTMLElement 的 draggable 属性：https://developer.mozilla.org/zh-CN/docs/Web/API/HTMLElement/draggable
- MDN，AbortController 与事件监听取消：https://developer.mozilla.org/zh-CN/docs/Web/API/AbortController

## 总结

自定义指令的本质是「挂在 VNode 上的一组回调」。编译期由 `withDirectives` 写进 `vnode.dirs`，运行期由渲染器在挂载、更新、卸载三个入口调用 `invokeDirectiveHook`，钩子按名字派发，`binding` 由指令定义、值、参数、修饰符拼装而成。

七个钩子的顺序不重要，重要的是每个钩子对应 patch 的哪一步。`created` 与 `beforeMount` 都在插入文档之前，读不到布局；`mounted` 走 post 队列，元素已在文档中但同批更新尚未全部结束；`updated` 只在组件重渲染时来，且可能被 `patchStyle` 覆盖指令写过的样式。

写生产级指令守住四条：测量放 `mounted` 并用 `ResizeObserver` 兜底零尺寸；监听器用 `AbortController` 在 `unmounted` 清理；样式优先走 CSS 变量，避免和渲染器抢同一属性；指令只做 DOM 增强，业务状态留在组件里。守住这四条，指令才是切面，否则就是藏起来的 bug。

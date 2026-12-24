# 深入前端: Vue3-组件更新触发链从响应式到 patch

> 改一个 `ref`，为什么只有用到它的组件重渲染，而不是整棵树？答案藏在 `trigger` 到 `patch` 之间的四段接力：依赖通知、调度入队、微任务冲刷、组件更新函数。本文按这四段拆开组件更新链，讲清 `queueJob` 的去重与排序、`shouldUpdateComponent` 的拦截条件，以及更新链断在哪一环会表现为「数据变了视图没变」。

## 纲要

- 一次赋值引发的四段接力
- 组件 effect 的创建与绑定
- trigger 如何定位到组件的调度器
- queueJob 的去重、排序与插入位置
- 微任务冲刷与 nextTick 的关系
- componentUpdateFn 的挂载与更新两分支
- shouldUpdateComponent 的拦截条件
- 父更新时子组件为什么同步执行
- render 之后的靶向 patch
- 更新链上的三个断点
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 一次赋值引发的四段接力

```typescript
const count = ref(0)
count.value++
```

这两行代码在 Vue 内部走过四个阶段。

第一阶段在响应式层。`count.value++` 先触发 `ref` 的 `set`，拿到旧值与新值，判断是否真的变了，变了就调用 `trigger`。`trigger` 从 `dep` 里取出所有订阅者，逐个通知。

第二阶段在调度层。订阅者里有一类是组件的渲染 effect，它身上挂着一个 `scheduler`。`trigger` 不直接执行 effect，而是调用 `effect.scheduler()`，把「重新渲染」这件事推迟出去。组件 effect 的 scheduler 就是 `() => queueJob(instance.job)`（3.5 起入队的是 `instance.job`；3.4 及以前是 `instance.update`）。

第三阶段在队列层。`queueJob` 把更新函数推进一个数组，去重、按组件 id 排序，然后用 `Promise.resolve().then(flushJobs)` 安排一次微任务冲刷。

第四阶段在渲染层。微任务执行 `flushJobs`，按顺序调用每个组件的 `update`，进入 `componentUpdateFn`，执行 `render` 得到新 VNode 树，再和旧树 `patch`，把差异写到 DOM。

```mermaid
flowchart LR
  A[ref.value 赋值] --> B[set 拦截]
  B --> C[trigger 取 dep 订阅者]
  C --> D[effect.scheduler]
  D --> E[queueJob 入队去重]
  E --> F[Promise.then 微任务]
  F --> G[flushJobs 按 id 排序]
  G --> H[componentUpdateFn]
  H --> I[render 生成新树]
  I --> J[patch 比对]
  J --> K[写入 DOM]
  G --> L[post 队列: updated 与 nextTick]
```

这四段的分工很清晰：响应式层只管「谁依赖了我」，调度层只管「什么时候执行、按什么顺序」，渲染层只管「怎么把差异写下去」。理解这条链，比背「Vue 是响应式的」有用得多。

## 组件 effect 的创建与绑定

组件挂载时，`setupRenderEffect` 会创建一个 `ReactiveEffect`，把组件更新函数作为它的 `fn`，同时传入一个调度器：

```typescript
const effect = (instance.effect = new ReactiveEffect(
  componentUpdateFn,
  NOOP
))

const update = (instance.update = effect.run.bind(effect))
const job = (instance.job = effect.runIfDirty.bind(effect))
job.i = instance
job.id = instance.uid
effect.scheduler = () => queueJob(job)
```

前两个参数分别是「执行体」「清理函数」，调度器在后面单独挂到 `effect.scheduler` 上。`componentUpdateFn` 才是真正渲染的地方；`update` 是直接跑渲染的入口，`job` 是带脏检查的入队入口，调度器与队列用后者。

`effect.run()` 做了什么？它把当前 effect 设为「活跃」，执行 `componentUpdateFn`，执行期间所有被读取的响应式数据都会把当前 effect 收进自己的 `dep`。这就是依赖收集：不是组件声明了哪些数据，而是这次渲染实际读了哪些数据。

收集的粒度是属性级。模板里只用了 `state.count`，`dep` 里就只有 `count` 对应的那一个集合；改 `state.name` 不会通知这个组件。这一点常被误解成「组件级依赖」，实际比组件细。

`instance.job` 上挂了一个 `id`（`job.id`），值等于 `instance.uid`。3.4 及以前这个 `id` 挂在 `instance.update` 上，3.5 才拆成 `update`/`job` 两个入口，本文按 3.5 口径。父组件的 `uid` 一定小于子组件，因为创建顺序是先父后子。这个 id 是后面排序的依据。

## trigger 如何定位到组件的调度器

`trigger` 的核心逻辑不复杂：

```typescript
export function trigger(target, type, key, newValue) {
  const depsMap = targetMap.get(target)
  if (!depsMap) return
  const deps = []
  if (key !== void 0) deps.push(depsMap.get(key))
  // 数组长度变化等特殊分支略
  const effects = new Set()
  for (const dep of deps) {
    if (dep) dep.forEach((effect) => effects.add(effect))
  }
  effects.forEach((effect) => {
    if (effect !== activeEffect) {
      if (effect.scheduler) effect.scheduler()
      else effect.run()
    }
  })
}
```

两个细节值得注意。

第一，`effect !== activeEffect` 的判断。正在执行的那个 effect 不会被自己触发，否则 `count.value = count.value + 1` 写在渲染函数里会立刻递归。这个判断只能挡住「同一个 effect 自触发」，挡不住「A 触发 B、B 又触发 A」的循环。

第二，有 `scheduler` 就走调度器，没有就同步执行。`watch` 的 effect 也有调度器，所以 `watch` 回调不会在赋值那一行同步执行；`computed` 的 effect 调度器更特殊，它只把 `_dirty` 置为 true 并通知下游，自己不重算。组件的渲染 effect 走 `queueJob`，因此更新是异步批量的。

这里能解释一个常见现象：在赋值语句后面立刻读 DOM，拿到的是旧值。因为 DOM 更新还在微任务队列里，同步代码执行完才轮到它。

## queueJob 的去重、排序与插入位置

`queueJob` 不长，但每一行都有原因：

```typescript
export function queueJob(job: SchedulerJob) {
  if (
    !queue.length ||
    !queue.includes(job, isFlushing && job.allowRecurse ? flushIndex + 1 : flushIndex)
  ) {
    if (job.id == null) {
      queue.push(job)
    } else {
      queue.splice(findInsertionIndex(job.id), 0, job)
    }
    queueFlush()
  }
}
```

三个动作。

去重：同一个组件的 `update` 在一次冲刷里只应该执行一次。组件在渲染中读了三个响应式数据，三个都变了，`trigger` 会调用三次 `scheduler`，`queueJob` 收到三次同一个函数引用，`includes` 把它挡住。这是批量更新的基础。

排序：有 `id` 的任务按 id 插入到合适位置，保证父组件先于子组件。为什么需要？父组件更新时可能给子组件传了新 props，子组件必须等父组件渲染完、拿到新 props 之后再更新，否则读到的还是旧值。按 uid 升序天然满足这个约束。

允许递归的例外：`isFlushing && job.allowRecurse` 时，查找起点是 `flushIndex + 1`，也就是允许当前正在执行的任务在队列尾部再排一次。这是给「更新过程中又改了自己的依赖」留的口子，没有它，某些合法的二次更新会被吞掉。

`queueFlush` 只做一件事：如果当前没有正在进行的冲刷，就把 `flushJobs` 挂到微任务上。多次 `queueJob` 只会产生一个微任务，因为 `currentFlushPromise` 非空时直接返回。

## 微任务冲刷与 nextTick 的关系

```typescript
const resolvedPromise = Promise.resolve()
let currentFlushPromise: Promise<void> | null = null

function queueFlush() {
  if (!isFlushing && !isFlushPending) {
    isFlushPending = true
    currentFlushPromise = resolvedPromise.then(flushJobs)
  }
}
```

`flushJobs` 里做四件事：清空 pending 标志、按 id 排序队列、依次执行、最后跑 post 队列并复位状态。执行过程中如果又有新的 `queueJob`，因为 `isFlushing` 为 true，新任务直接进队列，本轮循环继续消费，直到队列空。

`nextTick` 就是挂在同一个 Promise 上：

```typescript
export function nextTick<T>(this: T, fn?: () => void) {
  const p = currentFlushPromise || resolvedPromise
  return fn ? p.then(fn) : p
}
```

所以 `await nextTick()` 拿到的是「本轮更新全部写完」的时机。如果调用时还没有待冲刷的任务，`currentFlushPromise` 是 null，退化成 `resolvedPromise`，回调在下一个微任务执行，语义仍然是「等当前同步代码跑完」。

post 队列单独一层，装的是 `updated` 钩子、`watch` 的 `flush: 'post'` 回调、指令的 `mounted` 与 `updated`。它们必须在 DOM 更新之后执行，所以不能和组件更新混在同一个队列里。父子组件的 post 回调顺序是子先父后，因为子组件的 post 任务先入队。

## componentUpdateFn 的挂载与更新两分支

`componentUpdateFn` 一进来先判断组件有没有挂载过：

```typescript
if (!instance.isMounted) {
  // 首次挂载：执行 setup 返回的 render，创建子树，插入容器
  const subTree = (instance.subTree = renderComponentRoot(instance))
  patch(null, subTree, container, anchor, instance, parentSuspense, namespace)
  instance.isMounted = true
  // 排队 mounted 钩子
} else {
  // 更新：先处理父组件传来的新 vnode
  let { next, bu, u, parent, vnode } = instance
  if (next) {
    next.el = vnode.el
    updateComponentPreRender(instance, next, optimized)
  }
  const nextTree = renderComponentRoot(instance)
  const prevTree = instance.subTree
  instance.subTree = nextTree
  patch(prevTree, nextTree, hostParentNode(prevTree.el), getNextHostNode(prevTree), instance, parentSuspense, namespace)
  next.el = nextTree.el
  // 排队 updated 钩子
}
```

更新分支的第一件事是消费 `instance.next`。这个字段是父组件渲染时写进来的新 VNode，带着新的 props 和 slots。`updateComponentPreRender` 把它挂到 `instance.vnode` 上，同步 `props`、`attrs`、`slots`，清空 `next`。做完这一步，`render` 里读到的 `props` 才是新的。

这就是「父组件更新带动子组件更新」的真实路径：不是父组件主动调用子组件的更新函数，而是父组件重新渲染时创建了子组件的新 VNode，patch 发现类型相同、props 变了，把新 VNode 塞进 `instance.next`，再触发子组件的更新。

## shouldUpdateComponent 的拦截条件

父组件重渲染，不代表所有子组件都要重渲染。拦截发生在 `updateComponent` 之前：

```typescript
export function shouldUpdateComponent(prevVNode, nextVNode, optimized) {
  const { props: prevProps, children: prevChildren } = prevVNode
  const { props: nextProps, children: nextChildren, patchFlag } = nextVNode
  const emits = nextVNode.component!.emitsOptions

  if (nextVNode.dirs || nextVNode.transition) return true

  if (optimized && patchFlag >= 0) {
    if (patchFlag & PatchFlags.DYNAMIC_SLOTS) {
      return true
    }
    if (patchFlag & PatchFlags.FULL_PROPS) {
      if (!prevProps) return !!nextProps
      return hasPropsChanged(prevProps, nextProps, emits)
    } else if (patchFlag & PatchFlags.PROPS) {
      const dynamicProps = nextVNode.dynamicProps!
      for (let i = 0; i < dynamicProps.length; i++) {
        const key = dynamicProps[i]
        if (nextProps[key] !== prevProps[key] && !isEmitListener(emits, key)) {
          return true
        }
      }
    }
  } else {
    if (prevChildren || nextChildren) {
      if (!nextChildren || !(nextChildren as any).$stable) return true
    }
    if (prevProps === nextProps) return false
    if (!prevProps) return !!nextProps
    if (!nextProps) return true
    return hasPropsChanged(prevProps, nextProps, emits)
  }
  return false
}
```

先看指令与过渡：`nextVNode.dirs` 或 `nextVNode.transition` 存在时直接返回 true，组件上的指令必须让更新走到钩子那里。随后分两条路径：优化模式且带 `patchFlag` 时按标记比对，非优化路径才走下面四个判断按顺序短路。

插槽变化：优化路径里 `DYNAMIC_SLOTS` 标记直接返回 true；非优化路径里有插槽也默认要更新，除非编译器标记了 `$stable`（表示插槽内容由父组件编译期确定、不会变）。这也是「父组件重渲染导致子组件跟着渲染」的常见原因，哪怕 props 一个没变。

props 引用相同：非优化路径里 `prevProps === nextProps` 直接返回 false。编译器做静态提升时，同一个对象会被复用，这一条能挡掉大量无意义的子组件更新。

props 增减：一边有一边没有，直接判定需要更新。

逐键比对：`hasPropsChanged` 遍历新 props 的键，值不全等就返回 true；同时忽略 `onXxx` 形式的事件监听，因为事件处理函数每次渲染都是新引用，比了必然不等，会退化成「永远更新」。

优化路径里，`patchFlag` 只标了动态 props 时只遍历 `dynamicProps` 列出的键，不全量遍历（`FULL_PROPS` 才走 `hasPropsChanged`）。这是编译期给运行期的提示，也是 `PatchFlags` 存在的意义之一。

## 父更新时子组件为什么同步执行

父组件 patch 到子组件时，`updateComponent` 里有这么一行：

```typescript
instance.next = n2
invalidateJob(instance.update)
instance.update()
```

`invalidateJob` 把子组件的 `update` 从待冲刷队列里删掉，然后直接同步调用。为什么不等排队？

因为父组件的渲染还没结束，子组件的 DOM 必须紧跟着父组件的这次 patch 一起更新，否则中间会出现「父已更新、子还是旧 props」的不一致状态。同步执行保证一次 patch 走完，整棵子树的 DOM 是一致的。

这也解释了一个现象：在父组件的 `onUpdated` 里读子组件的 DOM，读到的是最新的。子组件的更新在父组件 patch 阶段就同步做完了，`onUpdated` 是 post 回调，更晚。

`invalidateJob` 的存在还避免了重复执行。父组件 patch 时，子组件可能因为自己的响应式数据变化已经排进了队列。如果不清掉，子组件会被更新两次：一次同步、一次排队。清掉之后只保留同步那次，队列里少一个任务。

## render 之后的靶向 patch

`renderComponentRoot` 执行组件的渲染函数，得到新树。带编译优化的模板会生成 `dynamicChildren`，也就是「这棵树里所有可能变化的节点」的扁平数组。patch 时先看有没有 `dynamicChildren`：

```typescript
if (dynamicChildren) {
  patchBlockChildren(n1.dynamicChildren!, dynamicChildren, el, parentComponent, parentSuspense, namespace)
} else if (!optimized) {
  patchChildren(n1, n2, el, null, parentComponent, parentSuspense, namespace)
}
if (patchFlag > 0) {
  if (patchFlag & PatchFlags.CLASS) {
    // 只更新 class
  }
  if (patchFlag & PatchFlags.STYLE) {
    // 只更新 style
  }
  if (patchFlag & PatchFlags.PROPS) {
    // 只更新 dynamicProps 里列出的键
  }
}
```

`dynamicChildren` 这一支与 `patchFlag` 判断平级、且放在 props 更新之前：即使某个 block 没带 `patchFlag`（最常见的是根元素包一层子节点），只要它收集了动态子节点，就会走 `patchBlockChildren`，子节点更新不会丢。`!optimized` 的兜底则覆盖手写 render 这类没有块优化的节点。`patchBlockChildren` 只遍历动态节点，跳过整棵静态子树。一个包含上百个静态节点的列表页，真正要比对的可能只有十几个。这是编译期与运行期配合带来的收益，纯运行时方案做不到。

靶向更新的前提是编译期能准确识别动态节点。用 `v-bind="obj"`（退化成 `FULL_PROPS`）、动态组件、手写 `h()` 创建的节点，编译器给不出精确标记，只能退化成全量比对。`v-html` 不算这一类：它编译成 `8 /* PROPS */` 加 `dynamicProps: ["innerHTML"]`，运行时只比对 `innerHTML` 一个键，仍是定向更新。这也是「模板比手写 render 快」这个说法成立的范围：模板里动态部分越少，优势越明显。

patch 的具体比对算法不是本文重点，只需要记住一点：更新链的最后一环是「按 VNode 差异改 DOM」，它拿到的是新树与旧树，不关心数据是怎么变过来的。

## 更新链上的三个断点

链路上任何一环断了，表现都是「数据变了视图没变」。三个高频断点：

第一，依赖没被收集。数据不在渲染函数里被读取，就不会进 `dep`。`setup` 里解构 `const { count } = state` 拿到的是快照；`shallowRef` 只监听 `.value` 的替换，不监听内部属性；`Object.freeze` 之后的对象不会被代理。这三种情况 `trigger` 都不会发生。

第二，effect 被停了。`effect.stop()` 会把订阅者从所有 `dep` 上摘除并清空 `deps`，之后赋值不再通知；`trigger` 本身没有「active 校验」这一步，停止后不再触发是因为它已经不在 dep 里。组件卸载、`watch` 手动停止、`scope.stop()` 都属于这一类。`KeepAlive` 缓存的组件不算停止，它只是不渲染。

第三，调度被绕过。直接改 DOM、直接改 `vnode.props`、在 `nextTick` 之外读取节点，都会看到「没更新」的假象。还有一种真实情况：更新函数抛错被上层吞掉，队列继续跑，但这个组件停在半更新状态。

排查顺序建议从第三往第一走：先确认 `nextTick` 之后 DOM 是否更新，再确认 effect 是否还活着，最后查依赖收集。反过来查容易在响应式原理里绕很久，实际问题是一次提前的 DOM 读取。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `ReactiveEffect` | `new ReactiveEffect(fn, trigger?, scheduler?)` | 副作用单元，组件渲染也用它 |
| `trigger` | `(target, type, key, newValue?) => void` | 通知 dep 里的订阅者 |
| `queueJob` | `(job: SchedulerJob) => void` | 入队去重排序，安排微任务 |
| `queueFlush` | `() => void` | 保证一轮只挂一个微任务 |
| `flushJobs` | `(flushPromise?) => void` | 排序执行队列，再跑 post 队列 |
| `queuePostFlushCb` | `(cb) => void` | 注册 DOM 更新后的回调 |
| `nextTick` | `(fn?) => Promise` | 挂在同一轮冲刷之后 |
| `shouldUpdateComponent` | `(prev, next, optimized) => boolean` | 判断子组件是否需要更新 |
| `invalidateJob` | `(job) => void` | 从队列移除任务，避免重复执行 |
| `updateComponentPreRender` | `(instance, nextVNode, optimized) => void` | 同步新 props、attrs、slots |

## Demo 简单示例

用一个最小组件观测整条链的执行顺序：

```vue
<script setup lang="ts">
import { ref, onUpdated, nextTick } from 'vue'

const count = ref(0)
let renderCount = 0

function inc() {
  count.value++
  console.log('赋值之后同步读 DOM', document.querySelector('#n')?.textContent)
  nextTick(() => {
    console.log('nextTick 读 DOM', document.querySelector('#n')?.textContent)
  })
}

onUpdated(() => {
  console.log('updated 钩子', count.value)
})
</script>

<template>
  <p id="n">{{ count }}</p>
  <button @click="inc">加一</button>
</template>
```

点击之后控制台顺序固定：赋值那一行读到旧值，`nextTick` 里读到新值，`updated` 在 `nextTick` 之前或同一批执行。这三个输出把「同步赋值、异步渲染」这件事钉死了。

再看父子更新顺序：

```vue
<!-- Parent.vue -->
<script setup lang="ts">
import { ref, onBeforeUpdate } from 'vue'
import Child from './Child.vue'

const msg = ref('a')
const local = ref(0)
onBeforeUpdate(() => console.log('parent beforeUpdate'))
</script>

<template>
  <Child :msg="msg" />
  <button @click="local++">只改父组件局部状态</button>
  <button @click="msg = msg + 'a'">改传给子组件的值</button>
</template>
```

```vue
<!-- Child.vue -->
<script setup lang="ts">
import { onBeforeUpdate } from 'vue'
const props = defineProps<{ msg: string }>()
let updates = 0
onBeforeUpdate(() => {
  updates++
  console.log('child beforeUpdate', updates, props.msg)
})
</script>

<template>
  <span>{{ props.msg }}</span>
</template>
```

点第一个按钮，父组件重渲染，子组件不重渲染，因为 `props` 没变且插槽稳定。点第二个按钮，父组件与子组件依次触发 `onBeforeUpdate`，日志里能看到 `parent beforeUpdate` 在 `child beforeUpdate` 之前，对应父组件先渲染、子组件后渲染。这两次点击的差异，就是 `shouldUpdateComponent` 的判定结果。注意 `<script setup>` 的函数体等价于 `setup()`，每个实例只执行一次，不能用顶层 `renders++` 观测更新次数，打点必须放进 `onBeforeUpdate` 这类更新钩子。

## 项目难点与解决方案

### 难点一：数据明明改了，视图不动

**现状**：从接口拿到列表后赋值 `state.list = res.data`，页面正常；用户点「加载更多」执行 `state.list.push(...more)`，接口返回了新数据，页面没反应。控制台打印 `state.list.length` 确实变大了。

**原因**：`state` 本身不是响应式对象。常见于从 `localStorage` 反序列化出来的对象直接挂到 `data` 之外，或者把普通对象赋给了 `shallowRef` 的 `.value` 内部属性。`push` 改的是原始对象，代理层完全不知情，`trigger` 不会发生。

**解法**：确认数据挂在 `reactive`、`ref`、`shallowRef` 的 `.value` 替换路径上。整体替换用 `state.list = [...state.list, ...more]`，保证走 `set`；必须原地改时确保对象本身是 `reactive` 包装过的。用 Vue Devtools 看组件依赖里有没有这个字段，没有就是没收集到。

### 难点二：父子组件更新顺序导致读到旧 props

**现状**：父组件在 `watch` 里改了一个值，子组件的 `watch` 立刻读自己的 props，拿到的是上一次的值。加一个 `setTimeout` 就好了，但不知道为什么要加。

**原因**：父组件的 `watch` 回调默认 `flush: 'pre'`，在组件更新之前执行。此时子组件的 props 还没同步，`instance.next` 尚未消费。父组件渲染、patch、子组件 `updateComponentPreRender` 之后，props 才是新值。

**解法**：需要读新 props 的场景把 `flush` 改成 `'post'`，或者直接在子组件里 `watch(() => props.xxx)`。不要在父组件的 `pre` 回调里读子组件状态，那是拿旧数据做判断。

### 难点三：无限更新循环

**现状**：控制台报 `Maximum recursive updates exceeded`，页面卡死。代码里只有一个 `watch`，回调里改了被监听的那个值。

**原因**：`watch` 回调里写回了自己监听的源，形成 `trigger → scheduler → 回调 → 赋值 → trigger` 的闭环。Vue 用一个递归计数器兜底，超过 100 次就抛错，避免真正栈溢出。

**解法**：回调里加相等判断，值没变直接 return；把「派生值」改成 `computed`，不要让 `watch` 承担换算职责；确实需要双向同步时，用两个独立的源加显式守卫，不要让 A 的 watcher 改 A。

## 面试考点精讲

### 题目1：修改一个响应式数据后，Vue 是怎么一步步更新到 DOM 的

**【标准答案】**
> 走四段：`trigger` 通知依赖，组件的渲染 effect 通过 `scheduler` 调 `queueJob` 入队，微任务里 `flushJobs` 按组件 id 排序执行，`componentUpdateFn` 重新 `render` 并 `patch` 出新 DOM。

① **依赖收集发生在渲染时**：组件挂载时 `setupRenderEffect` 创建 `ReactiveEffect`，把 `componentUpdateFn` 作为执行体。渲染过程中读到的每个响应式属性都把该 effect 收进自己的 `dep`，粒度是属性级而不是组件级。

② **trigger 走调度器而不是直接执行**：`trigger` 从 `dep` 取出订阅者，遇到带 `scheduler` 的 effect 就调用 `scheduler()`。组件 effect 的调度器是 `() => queueJob(update)`，所以渲染被推迟，不会在赋值那一行同步发生。

③ **queueJob 做去重与排序**：同一个 `update` 在一轮里只入队一次，有 `id` 的任务按 id 升序插入，保证父组件先于子组件。`queueFlush` 只在没有进行中的冲刷时挂一个微任务，多次赋值合并成一次刷新。

④ **componentUpdateFn 分挂载与更新两支**：更新分支先消费 `instance.next` 同步新 props 与 slots，再执行 `render` 得到新树，与旧树 `patch`，最后把 `updated` 钩子推进 post 队列。取舍在于异步批量提升了性能，代价是赋值后同步读 DOM 只能拿到旧值。

**【场景延伸】**
- 需要在 DOM 更新后立刻测量元素。答：`await nextTick()` 之后再读，或把逻辑放进 `onUpdated`，不要在赋值语句下一行直接 `getBoundingClientRect()`。
- 一次循环改了一百个字段。答：只会触发一轮冲刷，`queueJob` 的去重把一百次 `scheduler` 合并成一个任务，DOM 只更新一次。

**【追问】**
- 为什么组件更新要按 id 排序？答：父组件先渲染才能给子组件传新 props，子组件后更新才不会读到旧值，id 来自创建顺序，父一定小于子。
- `trigger` 会触发自己吗？答：不会，`trigger` 里判断 `effect !== activeEffect`，正在执行的 effect 被跳过，避免渲染中赋值导致自递归。

**【易错】** 认为赋值后 DOM 立即更新，在赋值下一行读 DOM 拿到旧值，误判为响应式失效。

### 题目2：父组件重新渲染，子组件一定会重新渲染吗

**【标准答案】**
> 不一定。`shouldUpdateComponent` 会比对 props、插槽与事件，props 引用相同或逐键全等就跳过子组件更新。插槽不稳定是子组件被动重渲染的最常见原因。

① **props 引用相同直接跳过**：编译器的静态提升会复用同一个 props 对象，`prevProps === nextProps` 时立即返回 false，整棵子树不动。这也是为什么把对象写在模板字面量里会导致每次都是新引用。

② **逐键比对忽略事件**：`hasPropsChanged` 遍历新 props 的键，值不全等就判定需要更新，但会跳过 `onXxx` 事件，因为内联箭头函数每次渲染都是新引用，不跳过就永远判定为变化。

③ **插槽是最容易漏的一环**：父组件传了插槽内容，子组件默认视为需要更新，除非编译器标记 `$stable`。这就是「props 没变但子组件还是渲染了」的常见来源，用 `v-slot` 的动态内容尤其明显。

④ **优化模式依赖 PatchFlags**：编译期标记了动态 props 的节点只比对对应键，不做全量遍历。手写 `h()` 或动态组件拿不到标记，退化成全量比对，性能差异在长列表里会放大。

**【场景延伸】**
- 子组件渲染很重，父组件频繁更新。答：确认传给子组件的 props 是否稳定，用 `shallowRef` 承载大对象，必要时用 `v-memo` 或把子组件拆成只依赖局部状态的独立块。
- 插槽内容导致子组件每次都渲染。答：把插槽内容提成稳定的组件或使用 `v-slot` 的稳定写法，避免在父模板里写每次重建的内联结构。

**【追问】**
- 父组件 patch 子组件时为什么同步执行而不是排队？答：先 `invalidateJob` 把子任务从队列移除，再直接 `instance.update()`，保证一次 patch 内父子 DOM 一致，也避免同一组件被更新两次。
- `v-memo` 能替代 `shouldUpdateComponent` 吗？答：不能，`v-memo` 是编译期生成的依赖数组比对，作用在元素或组件 VNode 上，`shouldUpdateComponent` 是运行期对 props 与插槽的判定，两者互补。

**【易错】** 用 `memo` 或 `React.memo` 的思维理解 Vue，以为「props 不变就一定不渲染」，忽略了插槽与 `$stable` 的影响。

### 题目3：`nextTick` 和组件更新是什么关系？为什么它能拿到最新 DOM

**【标准答案】**
> `nextTick` 返回的是当前这轮冲刷的 Promise。`flushJobs` 执行完组件更新与 post 回调后这个 Promise 才 resolve，所以 `await nextTick()` 之后 DOM 一定是最新的。

① **共用同一个 Promise**：`queueFlush` 把 `flushJobs` 挂到 `resolvedPromise.then` 上并存入 `currentFlushPromise`，`nextTick` 直接返回这个 Promise。没有待冲刷任务时退化成 `resolvedPromise`，语义仍是等当前同步代码跑完。

② **一轮冲刷包含两个队列**：组件更新队列先按 id 排序执行，然后执行 post 队列，`updated` 钩子、`watch` 的 `post` 回调、指令的 `updated` 都在后者。`nextTick` 在两者都结束后才 resolve。

③ **多次调用只等同一轮**：同步代码里连续调三次 `nextTick`，拿到的是同一个 Promise，回调按注册顺序执行。只有在回调里又改了数据，才会排下一轮。

④ **它是微任务不是宏任务**：`Promise.then` 在当前宏任务的微任务阶段执行，比 `setTimeout` 早。用 `setTimeout` 替代 `nextTick` 会多等一个宏任务，且在连续更新时可能错过中间态。

**【场景延伸】**
- 弹窗打开后要测量内容高度。答：`await nextTick()` 后测量，若内容含图片还要等 `img.onload` 或 `ResizeObserver`，`nextTick` 只保证 DOM 结构就绪，不保证资源加载完成。
- 单元测试里断言渲染结果。答：`await nextTick()` 再断言，测试环境的更新同样是异步批量的，直接断言会拿到初始状态。

**【追问】**
- `nextTick` 里再改数据会怎样？答：会开启下一轮冲刷，当前 Promise 已经 resolve，新任务进新队列，需要再 `await` 一次才能看到结果。
- 为什么 `updated` 钩子里可以安全读 DOM？答：`updated` 本身在 post 队列执行，此时本轮组件更新已全部完成，DOM 已写入。

**【易错】** 用 `setTimeout(fn, 0)` 替代 `nextTick`，在连续同步更新时拿到中间态，或者误以为 `nextTick` 会等待接口返回。

## 参考文档

- Vue 3 官方文档，深入响应式原理：https://cn.vuejs.org/guide/extras/reactivity-in-depth.html
- Vue 3 官方文档，渲染机制：https://cn.vuejs.org/guide/extras/rendering-mechanism.html
- Vue 3 源码，响应式 effect 与 trigger：https://github.com/vuejs/core/blob/main/packages/reactivity/src/effect.ts
- Vue 3 源码，调度器 queueJob 与 flushJobs：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/scheduler.ts
- Vue 3 源码，setupRenderEffect 与 patch：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/renderer.ts
- Vue 3 源码，shouldUpdateComponent：https://github.com/vuejs/core/blob/main/packages/runtime-core/src/componentRenderUtils.ts
- Vue 3 源码，PatchFlags 定义：https://github.com/vuejs/core/blob/main/packages/shared/src/patchFlags.ts

## 总结

组件更新是一条四段接力：`trigger` 找到依赖，`scheduler` 把执行推迟，`queueJob` 去重排序并安排微任务，`componentUpdateFn` 重新渲染并 patch。每一段都只做一件事，合起来才实现「改一个值只更新用到它的组件，且一次事件循环只刷新一次」。

三个数字决定行为。`id` 决定顺序，父组件永远先于子组件；`queue.includes` 决定去重，同一轮里一个组件只更新一次；`flushIndex` 与 `allowRecurse` 决定能不能在冲刷中再次入队。

三个断点决定排查方向。依赖没收住、effect 被停掉、调度被绕过，分别对应「对象不是响应式」「组件已卸载或 watch 已停止」「在错误的时机读 DOM」。遇到视图不更新，先确认 `nextTick` 之后的状态，再往回查，比直接钻进响应式源码快得多。

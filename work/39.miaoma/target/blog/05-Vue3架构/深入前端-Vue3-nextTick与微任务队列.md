# 深入前端: Vue3-nextTick 与微任务队列

> 改完数据立刻读 DOM 拿到的是旧值，这是 Vue 的异步更新队列在起作用。`nextTick` 不是延时工具，而是「等这一轮渲染队列跑完」的排队凭证，它的底座是一个 Promise 微任务。

## 纲要

- 现象：为什么改完数据读不到新 DOM
- 异步批量更新：队列、去重、排序
- 微任务与宏任务：事件循环里的两个队列
- 调度器的四个核心变量与两个阶段标记
- `queueJob` 与 `queueFlush` 的分工
- `flushJobs` 的执行顺序
- `nextTick` 的实现只有三行
- `nextTick` 与 `setTimeout` 的差别
- 常见失效场景与排查
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 现象：为什么改完数据读不到新 DOM

先看一段会让人困惑的代码：

```typescript
const count = ref(0)
const el = ref<HTMLElement>()

function increment() {
  count.value++
  console.log(el.value?.textContent) // 打印的还是旧值
}
```

数据已经改了，模板里绑定的也是同一个 `count`，但 DOM 没有同步变化。原因不是渲染慢，而是 Vue 故意把「数据变更」与「DOM 更新」拆成了两步：改数据只是把组件的更新任务推进队列，真正的 patch 要等到当前同步代码执行完、进入微任务时才做。

这个设计带来两个直接收益。第一是批量：一个事件回调里连续改十个响应式数据，组件只重新渲染一次。第二是去重：同一个组件在队列里只会出现一次，不管它的依赖被触发多少次。

代价是开发者必须知道「什么时候 DOM 才是新的」。`nextTick` 就是官方给出的等待点。

## 异步批量更新：队列、去重、排序

调度器维护一个 `queue` 数组，里面放的是待执行的 job，组件更新 job 就是组件的渲染 effect 包装出来的函数。它做三件事：

| 动作 | 目的 | 实现要点 |
|---|---|---|
| 入队去重 | 同一组件一次更新只渲染一次 | 用 `includes` 判断是否已在队列中 |
| 按 id 排序 | 父组件先于子组件更新 | 组件的 `uid` 递增，`findInsertionIndex` 找插入位置 |
| 微任务触发 | 当前同步代码执行完再统一跑 | `resolvedPromise.then(flushJobs)` |

排序这一条容易被忽略。父组件的 `uid` 比子组件小，队列按 id 升序执行，保证父组件先完成更新。如果不排序，子组件可能先于父组件 patch，拿到的是父组件更新前的 props，出现「子组件渲染了旧数据，父组件更新后又渲染一次」的重复工作。

去重这一条也有细节。默认情况下队列里已经存在的 job 不会重复入队，但允许递归的场景（比如 job 内部又触发了自己的依赖）需要放行，所以 `queueJob` 里判断 `includes` 时会带一个起始索引（`flushIndex` 或 `flushIndex + 1`），跳过的是队列中已经执行过的前缀，从而让正在执行的 job 仍有机会重新入队。

## 微任务与宏任务：事件循环里的两个队列

要理解 `nextTick`，必须先把事件循环的两个队列分清。

```mermaid
flowchart TD
    A[执行同步代码] --> B[清空微任务队列]
    B --> C{微任务里有新任务?}
    C -->|是| B
    C -->|否| D[取一个宏任务执行]
    D --> A
```

同步代码执行完后，引擎先把微任务队列清空，清空过程中新产生的微任务会被追加到同一队列继续执行，直到队列为空。然后才从宏任务队列取下一个任务，进入下一轮循环。

| 类型 | 典型 API | 执行时机 | 与渲染的关系 |
|---|---|---|---|
| 微任务 | `Promise.then`、`queueMicrotask`、`MutationObserver` | 当前同步代码之后，本轮循环结束前 | 全部执行完才可能触发浏览器渲染 |
| 宏任务 | `setTimeout`、`setInterval`、`MessageChannel`、I/O 回调 | 下一轮事件循环 | 可能插入一次浏览器渲染 |

Vue 的调度器选的是微任务，用 `Promise.resolve()` 创建一个已决议的 Promise，再 `.then(flushJobs)`。这样更新在当前任务结束后立刻执行，不用等下一轮循环，也不受 `setTimeout` 最小延迟的影响。

从 `scheduler.ts` 的实现看，Vue 的调度队列就是一个简单队列：只有 id 排序与去重，没有 React 那样的优先级处理。这个差异点出了两边调度模型的不同：React 有 lane 优先级与时间切片，Vue 的简单队列也够用，因为 Vue 的更新粒度是组件级，不需要在渲染中途让出主线程。

## 调度器的四个核心变量与两个阶段标记

下面的源码片段按 Vue 3.4.x 的调度器来讲，3.5 的重构差异在末段统一说明。与本节相关的状态可以分成四个核心变量和两个阶段标记，一次列全：

```typescript
const queue: SchedulerJob[] = []
const resolvedPromise = Promise.resolve() as Promise<any>
let currentFlushPromise: Promise<void> | null = null
let flushIndex = 0
let isFlushing = false
let isFlushPending = false
```

四个核心变量：`queue` 是待执行队列；`resolvedPromise` 是一个已经决议的 Promise，作为微任务的发射器，全局只创建一次，避免每次更新都新建 Promise；`currentFlushPromise` 指向「本轮刷新」的 Promise，`nextTick` 靠它把自己挂到刷新之后；`flushIndex` 记录当前执行到的下标，去重的 `includes` 判断也要用到它。

两个阶段标记：`isFlushing` 表示正在执行队列，`isFlushPending` 表示已经安排了微任务但还没开始执行。两者互斥，保证同一时刻只有一个刷新流程。

版本差异单独记一笔：Vue 3.5 删除了 `isFlushPending`，`queueFlush` 只判断 `!currentFlushPromise`；去重从 `queue.includes` 改为 `job.flags & 1` 位标记；`flushIndex` 初值改为 -1；卸载保护从 `job.active !== false` 改为 `job.flags & 8`。本文的源码片段统一按 3.4.x 口径，不混用两版变量。

## queueJob 与 queueFlush 的分工

`queueJob` 只负责「把任务放进队列」，不负责执行：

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

逻辑分三步。第一步判断是否重复，`allowRecurse` 为 false 的 job 在队列里存在就跳过。第二步按 id 插入到合适位置，`id` 为 null 的 job 直接追加到末尾（这类通常是 `watch` 的 `pre` 回调之外的普通任务）。第三步调 `queueFlush` 安排刷新。

`queueFlush` 才是真正把微任务挂上去的地方：

```typescript
function queueFlush() {
  if (!isFlushing && !isFlushPending) {
    isFlushPending = true
    currentFlushPromise = resolvedPromise.then(flushJobs)
  }
}
```

这里赋值 `currentFlushPromise` 是 `nextTick` 能正确排序的关键。只要本轮刷新已经安排，`currentFlushPromise` 就非空，`nextTick` 的回调会被挂到这个 Promise 的 `then` 上，也就是「本轮队列跑完之后」。

## flushJobs 的执行顺序

`flushJobs` 是队列的真正消费者，结构是一个带 `finally` 的循环：

```typescript
function flushJobs(seen?: CountMap) {
  isFlushPending = false
  isFlushing = true

  queue.sort(comparator)

  try {
    for (flushIndex = 0; flushIndex < queue.length; flushIndex++) {
      const job = queue[flushIndex]
      if (job && job.active !== false) {
        callWithErrorHandling(job, null, ErrorCodes.SCHEDULER)
      }
    }
  } finally {
    flushIndex = 0
    queue.length = 0
    flushPostFlushCbs(seen)
    isFlushing = false
    currentFlushPromise = null
    if (queue.length || pendingPostFlushCbs.length) {
      flushJobs(seen)
    }
  }
}
```

几个细节值得注意。

`queue.sort(comparator)` 在循环前排序一次，比较函数是 `(a, b) => getId(a) - getId(b)`，`getId` 把 null 的 id 当成 `Infinity`。所以没有 id 的任务排在最后执行。

`job.active !== false` 是卸载保护。组件在队列里排队后被卸载，它的 job 会被标记 `active = false`，循环里直接跳过，避免对已卸载实例做 patch。

`finally` 里先清空队列再执行 `flushPostFlushCbs`。`post` 回调（`watch` 的 `flush: 'post'`、`onUpdated`）在组件更新之后执行，所以要等主队列跑完。执行完 post 回调后如果队列又非空（post 回调里改了数据），递归调用一次 `flushJobs`，这就是「同一轮里可能刷新多次」的来源。

`currentFlushPromise = null` 放在 `finally` 里，意味着本轮刷新彻底结束后，后续的 `nextTick` 会退回 `resolvedPromise`，直接排到下一个微任务。

## nextTick 的实现只有三行

```typescript
export function nextTick<T>(this: T, fn?: (this: T) => void): Promise<void> {
  const p = currentFlushPromise || resolvedPromise
  return fn ? p.then(this ? fn.bind(this) : fn) : p
}
```

第一行选底座：如果当前有正在进行的刷新，就用 `currentFlushPromise`，回调排在队列之后；否则用已决议的 `resolvedPromise`，回调排到当前微任务队列末尾。

第二行决定返回形态：传了回调就 `then` 上去并返回这个 Promise，没传就返回底座本身。所以 `await nextTick()` 与 `nextTick(fn)` 是同一套机制的两种用法。

`fn.bind(this)` 是为了保留调用上下文。在选项式 API 里 `this` 指向组件实例，`nextTick` 内部如果不绑定，回调里的 `this` 会丢。

这三行解释了一个常见疑问：为什么在 `nextTick` 回调里改数据，还能再触发一次更新？因为此时 `currentFlushPromise` 已被置空，回调本身在微任务里执行，改数据会重新走 `queueJob → queueFlush`，安排下一轮微任务刷新。不会死循环，但会多一轮渲染。

## nextTick 与 setTimeout 的差别

| 维度 | `nextTick` | `setTimeout(fn, 0)` |
|---|---|---|
| 任务类型 | 微任务 | 宏任务 |
| 执行时机 | 当前同步代码后立即，早于浏览器渲染 | 下一轮事件循环，通常晚于渲染 |
| 最小延迟 | 无 | 嵌套调用有 4ms 起步的限制 |
| 与更新的顺序 | 保证在本轮 DOM patch 之后 | 可能在 patch 前也可能在后，取决于时序 |
| 适用场景 | 等 Vue 更新完读 DOM | 需要让出主线程、等布局或网络 |

用 `setTimeout` 等 DOM 更新在多数情况下也能跑通，但它是「碰巧跑通」：如果浏览器在两轮任务之间插入了一次渲染，读到的确实是新 DOM；如果没插入，读到的还是旧的。`nextTick` 是确定性保证，因为它的回调挂在 `flushJobs` 之后。

## 常见失效场景与排查

**在 `setup` 顶层直接 `await nextTick()` 后读 DOM。** 此时组件还没挂载，模板里的 ref 是 null。要在 `onMounted` 之后读，或者把逻辑放进 `watch` 的 `flush: 'post'` 回调。

**`v-if` 切换后立刻读元素。** `v-if` 为 false 时元素被卸载，ref 被置空；置为 true 后元素要等下一次 patch 才创建。必须 `await nextTick()` 再读，且要判空。

**在 `nextTick` 里读子组件暴露的方法。** 子组件的 `expose` 在父组件 patch 完成后才可用，父组件如果在自己的更新 job 里同步调用，拿到的是旧实例。同样要等一次 `nextTick`。

**误以为 `nextTick` 会等待所有异步任务。** 它只等 Vue 的渲染队列，不等接口请求、不等 `setTimeout`、不等图片加载。

**在 SSR 里依赖 `nextTick` 读 DOM。** 服务端没有 DOM，`nextTick` 的 Promise 仍然存在，但读不到任何元素。相关逻辑要放到 `onMounted` 里，服务端渲染阶段直接跳过。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `nextTick` | `nextTick(fn?): Promise<void>` | 等本轮 DOM 更新完成后执行 |
| `queueJob` | `(job: SchedulerJob) => void` | 把任务推入调度队列并安排刷新 |
| `queueFlush` | `() => void` | 用微任务安排一次 `flushJobs` |
| `flushJobs` | `() => void` | 排序、执行主队列、执行 post 回调 |
| `queuePostFlushCb` | `(cb) => void` | 把回调排到组件更新之后 |
| `resolvedPromise` | `Promise<void>` | 全局复用的已决议 Promise |
| `currentFlushPromise` | `Promise<void> \| null` | 当前刷新的 Promise，`nextTick` 的底座 |

## Demo 简单示例

第一个例子验证「同步读旧值、`nextTick` 读新值」：

```vue
<script setup lang="ts">
import { ref, nextTick } from 'vue'

const count = ref(0)
const box = ref<HTMLElement>()

async function increment() {
  count.value++
  console.log('sync:', box.value?.textContent)   // 0

  await nextTick()
  console.log('after tick:', box.value?.textContent) // 1
}
</script>

<template>
  <div ref="box">{{ count }}</div>
  <button @click="increment">+1</button>
</template>
```

第二个例子手写一个四十行左右的迷你调度器，把队列、去重、微任务刷新串起来：

```javascript
const queue = []
const resolvedPromise = Promise.resolve()
let currentFlushPromise = null
let isFlushPending = false

function queueJob(job) {
  if (!queue.includes(job)) {
    queue.push(job)
    queueFlush()
  }
}

function queueFlush() {
  if (!isFlushPending) {
    isFlushPending = true
    currentFlushPromise = resolvedPromise.then(flushJobs)
  }
}

function flushJobs() {
  isFlushPending = false
  queue.sort((a, b) => (a.id ?? Infinity) - (b.id ?? Infinity))
  try {
    for (let i = 0; i < queue.length; i++) {
      queue[i].run()
    }
  } finally {
    queue.length = 0
    currentFlushPromise = null
  }
}

function nextTick(fn) {
  const p = currentFlushPromise || resolvedPromise
  return fn ? p.then(fn) : p
}

// 模拟两个组件，id 小的父组件先执行
const child = { id: 2, run: () => console.log('child render') }
const parent = { id: 1, run: () => console.log('parent render') }

queueJob(child)
queueJob(parent)
queueJob(child) // 去重，不会重复执行

nextTick(() => console.log('dom updated'))
console.log('sync end')
```

输出顺序是 `sync end`、`parent render`、`child render`、`dom updated`。这个顺序正是 Vue 的行为：同步代码先跑完，队列按 id 排序执行，`nextTick` 回调挂在刷新之后。

## 项目难点与解决方案

### 难点一：以为 DOM 已更新，实际拿到旧节点

**现状**：在事件回调里改完数据，紧接着用 `ref` 拿元素做 `scrollTop` 设置或 `focus`，元素位置或内容还是旧的，偶发失效，难以复现。

**原因**：Vue 的更新是异步批量的，同步代码执行期间 DOM 一定没变。更隐蔽的情况是元素被 `v-if` 卸载后重建，`ref` 在 patch 前是 null，读属性直接报错。

**解法**：需要读 DOM 的地方统一 `await nextTick()`，并对 ref 判空。组件挂载前的逻辑放 `onMounted`，props 变化后操作 DOM 放 `watch(..., { flush: 'post' })`。团队层面可以在封装组合式函数时内部消化 `nextTick`，对外暴露「数据变了就能读」的语义，避免每个调用方都记得加。

### 难点二：在 nextTick 里改数据导致重复渲染

**现状**：在一个 `nextTick` 回调里根据 DOM 尺寸调整状态，状态又触发渲染，渲染又触发回调里注册的监听，形成两到三轮更新，页面闪烁。

**原因**：`nextTick` 回调执行时 `currentFlushPromise` 已置空，回调里改数据会重新走 `queueJob` 与 `queueFlush`，安排新一轮微任务。如果回调里注册了 `ResizeObserver` 之类的监听，还会形成「渲染 → 尺寸变 → 改状态 → 再渲染」的循环。

**解法**：回调里只做读取与一次性计算，写操作尽量合并到同一个同步块；监听器在 `onBeforeUnmount` 里断开；确实需要循环校正时加节流或用一个「已在处理中」的标志位短路。

### 难点三：在 SSR 或测试环境里 nextTick 行为不一致

**现状**：本地开发正常，SSR 首屏渲染时报 `document is not defined`，或者单元测试里 `await nextTick()` 之后断言仍然失败。

**原因**：服务端没有真实 DOM，`nextTick` 的 Promise 照常决议，但任何依赖 `document` 的读取都会抛错。测试环境里如果用了 `@vue/test-utils`，组件的更新同样走微任务，断言前必须 `await nextTick()`，否则读到的是挂载时的快照。

**解法**：所有 DOM 读取放进 `onMounted` 或客户端专属的 `onMounted` 分支，SSR 阶段直接返回。测试里统一在断言前 `await nextTick()`。一次 `nextTick` 覆盖整轮 flush：父组件 patch 期间入队的子组件 job 会在同一轮 flush 内执行完毕，不需要为嵌套组件再等一次；只有当新更新排在 flush 之后（例如在 `flush: 'post'` 回调里又改了数据）才需要再 `await nextTick()` 一次。

## 面试考点精讲

### 题目1：nextTick 为什么能保证拿到更新后的 DOM？内部是怎么实现的

**【标准答案】**

> 因为 Vue 把组件更新放进一个微任务队列，`nextTick` 把回调挂在这个队列对应 Promise 的 then 上，队列跑完回调才执行。

① **更新是异步批量的**：修改响应式数据会触发组件渲染 effect 的调度器，调度器不立即执行 patch，而是 `queueJob` 把任务推进 `queue`，再由 `queueFlush` 用 `resolvedPromise.then(flushJobs)` 安排一次微任务。

② **刷新过程有明确的 Promise**：`queueFlush` 里把 `currentFlushPromise = resolvedPromise.then(flushJobs)` 存下来，这个 Promise 决议的时机就是「本轮队列执行完」。

③ **nextTick 复用它**：`const p = currentFlushPromise || resolvedPromise; return fn ? p.then(fn) : p`。有刷新在进行就排在刷新之后，没有就直接排到微任务队尾，两种情况都保证回调执行时 DOM 已是最新。

④ **顺序由队列保证**：`flushJobs` 先按 id 排序执行主队列，再 `flushPostFlushCbs` 执行 post 回调，最后才轮到 `p.then` 上的 `nextTick` 回调。所以 `nextTick` 看到的是「组件已 patch、post 钩子已跑完」的状态。

**【机制串联】**

数据变更 → `trigger` → 渲染 effect 的调度器 → `queueJob` → `queueFlush` 记录 `currentFlushPromise` → 微任务 `flushJobs` 排序执行 → patch DOM → `flushPostFlushCbs` → `nextTick` 回调执行。

**【场景延伸】**

- 在 `nextTick` 回调里再改一次数据。答：会重新入队并安排下一轮微任务刷新，不会死循环，但会多一次渲染，能合并的写操作要提前合并。
- 连续多次 `await nextTick()`。答：第一次等到本轮刷新结束，后续如果没有新的更新，`currentFlushPromise` 为空，直接排到微任务队尾，立即决议。

**【追问】**

- 为什么不用 `setTimeout` 而用 Promise。答：微任务在当前任务结束后立即执行，早于浏览器渲染，延迟最低且顺序确定；`setTimeout` 是宏任务，可能插入渲染，还有最小延迟。
- `nextTick` 返回 Promise，那 `await nextTick()` 和 `nextTick().then()` 有区别吗。答：没有本质区别，都是等同一个 Promise 决议，`await` 只是语法糖。

**【易错】** 说 `nextTick` 会「强制 DOM 立即更新」。它只是排队等待，真正的 patch 由调度器在微任务里完成，`nextTick` 不参与渲染。

### 题目2：Vue 为什么要把更新做成异步批量？同步更新会有什么问题

**【标准答案】**

> 因为同步更新会让一次交互触发多次渲染，异步批量把同一轮里的多次变更合并成一次 patch，既省性能又保证父子顺序。

① **合并重复渲染**：一个方法里连续改 `a`、`b`、`c` 三个被模板使用的状态，同步模型下要 patch 三次，异步模型下三个 job 指向同一个组件，去重后只 patch 一次。

② **保证父子顺序**：队列按组件 `uid` 排序，父组件先更新，子组件拿到的是新 props。同步模型下如果子组件先被触发，会先渲染旧 props，父组件更新后再渲染一次，出现闪烁与重复计算。

③ **避免中间态**：同步 patch 会让 DOM 短暂停留在「只改了一半」的状态，浏览器可能在这个中间态插入一次绘制。批量更新让 DOM 一次性到达终态。

④ **代价是时序不可见**：开发者必须知道「改完不等于渲染完」，需要显式 `nextTick`。这是用一点心智负担换整体吞吐，Vue 选择把它封装成一个 API 而不是让用户自己管队列。

**【机制串联】**

多次 `set` → 多次 `trigger` → 同一个渲染 effect 多次 `queueJob` → `includes` 去重 → 一次 `flushJobs` → 一次 patch → DOM 到终态。

**【场景延伸】**

- 需要在一次交互后测量元素最终高度。答：`await nextTick()` 再读，此时批量更新已完成，读到的是终态尺寸。
- 需要在更新前读取旧 DOM 做动画起点。答：用 `onBeforeUpdate` 或 `watch` 的 `flush: 'pre'`，此时 DOM 还是旧值。

**【追问】**

- 去重是按组件还是按 effect。答：按 job，组件的渲染 effect 对应一个 job，所以同一组件多次触发只入队一次；不同组件各自入队。
- 批量更新会不会导致某些中间状态永远不渲染。答：会，这是设计目标。如果业务需要观察中间态，只能拆成多次 `await nextTick()` 或在每次修改后手动刷新。

**【易错】** 认为异步更新意味着「更新丢失」。队列只合并同一轮里的重复任务，不丢弃最终状态，最后一次写入一定生效。

### 题目3：nextTick 和 setTimeout 0 都能等 DOM，为什么优先用 nextTick

**【标准答案】**

> 因为 `nextTick` 是微任务且明确挂在渲染队列之后，时序确定；`setTimeout` 是宏任务，可能晚于渲染也可能被浏览器插队，只能算碰巧生效。

① **任务类型不同**：`nextTick` 基于 `Promise.then`，属于微任务，在当前同步代码结束后立即执行；`setTimeout` 是宏任务，要等下一轮事件循环。

② **与渲染的相对位置不同**：微任务全部清空后才可能触发浏览器渲染，所以 `nextTick` 回调执行时 DOM 已 patch 但页面还没绘制；`setTimeout` 的回调可能在渲染前也可能在渲染后，取决于浏览器调度。

③ **延迟不同**：`setTimeout(fn, 0)` 在嵌套调用五层以上时会被规范抬到 4ms 起步，大量使用时累积延迟明显；微任务没有最小延迟。

④ **语义不同**：`nextTick` 的语义是「等 Vue 本轮更新结束」，与框架的调度绑定；`setTimeout` 的语义是「稍后执行」，用它等 DOM 属于借用，框架调整调度策略时行为会变。

**【机制串联】**

`nextTick` → `currentFlushPromise.then` → 微任务队列 → 当前任务结束后清空 → DOM 已更新。`setTimeout` → 宏任务队列 → 下一轮循环 → 可能插入一次渲染 → 时序不确定。

**【场景延伸】**

- 需要等浏览器完成布局后再读 `getBoundingClientRect`。答：`nextTick` 后 DOM 已更新但布局可能未计算，读取会强制同步布局，仍然能拿到正确值，只是有性能成本；需要等绘制完成则用 `requestAnimationFrame`。
- 在 `nextTick` 里做大量计算导致掉帧。答：把计算拆到 `requestIdleCallback` 或 `setTimeout`，`nextTick` 只做必须与 DOM 同步的部分。

**【追问】**

- `queueMicrotask` 能替代 `nextTick` 吗。答：不能保证顺序。`queueMicrotask` 排在当前微任务队尾，可能与 Vue 的 `flushJobs` 交错，拿不到「本轮更新已完成」的保证。
- `nextTick` 在组件卸载后调用还有效吗。答：Promise 仍会决议，回调会执行，但此时组件已卸载，读 ref 得到 null，写状态也不会再触发该组件渲染。

**【易错】** 把 `nextTick` 当成「延时 0 毫秒」。它没有任何延时概念，只是排队，执行时机由微任务队列决定。

## 参考文档

- Vue 3 官方文档，nextTick：https://cn.vuejs.org/api/general.html#nexttick
- Vue 3 官方文档，异步更新队列：https://cn.vuejs.org/guide/essentials/reactivity-fundamentals.html
- Vue 3.4.x 源码，`scheduler.ts`：https://github.com/vuejs/core/blob/v3.4.38/packages/runtime-core/src/scheduler.ts
- Vue 3.4.x 源码，`nextTick` 定义：https://github.com/vuejs/core/blob/v3.4.38/packages/runtime-core/src/scheduler.ts
- MDN，事件循环与微任务：https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Event_loop
- MDN，Promise 与微任务：https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Guide/Using_promises

## 总结

`nextTick` 的三行代码背后是一整套异步更新机制：`queueJob` 入队去重并按 id 排序，`queueFlush` 用 `resolvedPromise.then(flushJobs)` 把刷新挂到微任务上，`flushJobs` 执行主队列后再跑 post 回调，最后 `nextTick` 的回调才执行。

它解决的不是「延时」问题，而是「排序」问题：把「等这一轮渲染结束」这件事变成一个确定的 Promise，让开发者不必猜浏览器什么时候绘制。

理解它的前提是分清微任务与宏任务，理解它的边界是知道它只等 Vue 的队列，不等网络、不等图片、不等 `setTimeout`。

# 深入前端: Vue3-Vuex 的 mutation 与 action 分层及严格模式

> Vuex 的核心不是「一个全局对象」，而是「一条只能从 mutation 进入的写入通道」。本文按 state、getter、mutation、action 四层拆开这条通道，讲清 mutation 为什么必须同步、严格模式靠什么抓违规、模块化之后命名空间怎么落到 `commit` 上，以及这套分层在 Pinia 里被砍掉了哪一刀。

## 纲要

- 从组件传参到集中状态：Vuex 要解决的问题
- 四件套的职责边界
- 单向数据流的完整链路
- mutation 为什么必须同步
- action 的异步编排与提交方式
- 严格模式的实现与代价
- modules 与 namespaced 的路径拼接
- getter 的缓存与依赖
- TypeScript 下的类型断链
- Vuex 与 Pinia 的分层差异
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 参考文档
- 总结

## 从组件传参到集中状态：Vuex 要解决的问题

三个层级的组件要共享同一份数据时，`props` 下行加 `emit` 上行会迅速失控。A 改了一个值，要经过 B 转发给 C，C 再通过事件把结果传回 A，中间任何一层改动都要同步改三处。跨路由的场景更麻烦，两个页面根本没有父子关系，只能把状态提到共同祖先，或者塞进 `window`。

Vuex 的做法是把状态从组件树里抽出来，放进一个独立的 store，组件只负责读和发指令。最小例子是一个计数器：`state` 里放 `count`，`mutations` 里放加减，`actions` 里放异步操作，组件里用 `$store.state.count` 读、用 `$store.commit` 写。

这个模型和 React 生态里的 Flux、Redux 是同一套思路。Vuex 早期借鉴 Flux，单向数据流与 Redux 一致：改状态必须经过一个显式的动作，动作由纯函数处理。差别在实现层面，Redux 用 reducer 返回新对象，Vuex 直接改响应式对象，靠 Vue 的响应式系统通知视图。

## 四件套的职责边界

| 层 | 职责 | 能不能改 state | 能不能异步 | 类比 |
|---|---|---|---|---|
| `state` | 存放数据 | 是数据本身 | 无 | 组件里的 `data` |
| `getters` | 派生计算 | 不能 | 不能 | 组件里的 `computed` |
| `mutations` | 唯一写入入口 | 只能在这里改 | 不能 | Redux 的 reducer |
| `actions` | 编排流程 | 不能直接改 | 能 | Redux 的 thunk |

`state` 是一棵普通对象树，Vuex 用 `reactive` 包一层，读取时收集依赖，写入时触发更新。`getters` 的入参是 `state` 与其他 `getter`，返回值会被缓存，只有依赖变化才重算，语义和 `computed` 一致。`mutations` 的每个函数接收 `(state, payload)`，函数体里直接改 `state`。`actions` 接收一个与 store 实例同构的上下文对象，通过 `context.commit` 提交 mutation，通过 `context.dispatch` 串联其他 action。这里要把 getter 与 mutation 分清：getter 是派生计算值，mutation 是唯一允许改 state 的函数；面试常拿两者的区别筛人。

四个层的边界可以用一句话概括：读走 state 与 getters，写只走 mutations，异步只走 actions。唯一会被运行时强制的是写入必须发生在 mutation 里；其余两条靠约定与评审。

## 单向数据流的完整链路

```mermaid
flowchart LR
  C[组件] -->|dispatch| A[action]
  A -->|commit| M[mutation]
  M -->|直接赋值| S[state]
  S -->|响应式触发| G[getter]
  G -->|派生值| C
  S -->|直接读取| C
  A -->|可发起请求| API[后端接口]
  API -->|返回数据| A
```

这条链上有两个约束。第一，组件不能直接写 state，必须经过 `commit` 或 `dispatch`。第二，action 不能直接写 state，也必须 `commit`。约束的目的不是洁癖，而是让每一次变更都留下痕迹：devtools 能记录 mutation 的名称与载荷，时间旅行才有依据。

链路的实际执行顺序是同步的：`commit` 调用 mutation 函数，函数体执行完，state 已经变了，响应式系统在同一个调用栈里触发 watcher，视图更新被排进微任务队列。`dispatch` 则可能返回 Promise，因为 action 里可以 `await`。

## mutation 为什么必须同步

这是 Vuex 最容易被问、也最容易被答错的一点。常见答法是「因为规范这么写」，这不是答案。

真正的原因有三个。第一，devtools 的时间旅行依赖「一次 mutation 对应一次状态快照」。如果 mutation 里写 `setTimeout`，`commit` 返回时状态还没变，devtools 记录的快照是旧的；等定时器触发，状态变了但没有对应的 mutation 记录，快照与记录错位，回放就会乱。

第二，严格模式的检测依赖同步断言。Vuex 4 对 `store._state.data` 挂了一个 `deep: true`、`flush: 'sync'` 的 `watch`，每次状态变化同步执行回调，检查 `store._committing` 标志。这个标志在 mutation 函数执行前置 true、执行后置 false。如果 mutation 里异步改状态，回调触发时 `_committing` 已经回到 false，直接被判定为「在 mutation 之外修改 state」。

第三，异步的中间态没有明确的归属。请求发出、等待、返回，这三次状态变化如果都算在一个 mutation 里，回滚时无法判断应该回到哪一步；拆成三个 mutation 又失去了原子性。Vuex 的选择是把异步留在 action，把每次状态变化收敛成独立的、同步的 mutation。

标准分层写法如下：

```typescript
import { createStore } from 'vuex'

export const store = createStore({
  state: () => ({
    count: 0,
    loading: false,
  }),
  getters: {
    double: (state) => state.count * 2,
  },
  mutations: {
    INCREMENT(state, step: number) {
      state.count += step
    },
    SET_LOADING(state, value: boolean) {
      state.loading = value
    },
  },
  actions: {
    async incrementAsync({ commit }, step: number) {
      commit('SET_LOADING', true)
      await new Promise((resolve) => setTimeout(resolve, 300))
      commit('INCREMENT', step)
      commit('SET_LOADING', false)
    },
  },
})
```

`INCREMENT` 是同步的纯赋值，`incrementAsync` 负责等待与编排。组件里 `store.commit('INCREMENT', 1)` 同步加一，`store.dispatch('incrementAsync', 1)` 走异步路径，两种入口最终都落到同一个 mutation 上。

## action 的异步编排与提交方式

action 的第一个参数是 context，结构包含 `state`、`getters`、`commit`、`dispatch`、`rootState`、`rootGetters`。它不是 store 实例本身，但接口对齐，所以 `context.commit` 与 `store.commit` 用法一致。

`dispatch` 可以返回 Promise，因此 action 之间可以串行：

```typescript
actions: {
  async loadDetail({ dispatch, commit }, id: string) {
    commit('SET_LOADING', true)
    try {
      const detail = await dispatch('fetchDetail', id)
      commit('SET_DETAIL', detail)
    } finally {
      commit('SET_LOADING', false)
    }
  },
  async fetchDetail(_, id: string) {
    const res = await fetch(`/api/detail/${id}`)
    return res.json()
  },
}
```

`dispatch` 与 `commit` 的差别很直白：`commit` 打到 mutation，`dispatch` 打到 action。实际项目里这个差别会放大成两层职责：action 负责「要不要发请求、发几次、失败了怎么重试」，mutation 负责「把结果写进 state 的哪几个字段」。

有一个容易忽略的点：`dispatch` 的返回值是 action 的返回值，不是 mutation 的。想在组件里拿到请求结果，应该在 action 里 `return`，而不是去 `store.state` 里捞。后者在并发场景下会读到别的请求写进去的值。

## 严格模式的实现与代价

开启方式是在 `createStore` 里加一个字段：

```typescript
export const store = createStore({
  strict: true,
  state: () => ({ count: 0 }),
  mutations: {
    INCREMENT(state) {
      state.count++
    },
  },
})
```

开启后，任何绕过 mutation 的写入都会在开发环境抛错：

```typescript
store.state.count++ // Error: do not mutate vuex store state outside mutation handlers.
```

实现机制不复杂：Vuex 4 在 store 构造时由 `resetStoreState` 给 `_state.data` 挂一个深度、同步的 watcher（`strict: true` 才挂），回调里断言 `_committing` 为真；`install(app)` 只负责把 store 注入组件与挂 devtools，严格模式与它无关。`_committing` 只在 `_withCommit` 包裹 mutation 执行期间为 true。所以严格模式抓住的不是「谁改的」，而是「改的时候有没有处在 mutation 调用栈里」。

代价也很直接。深 watcher 在每次状态变化时都要遍历整棵 state 树做比对，state 越大越慢；`flush: 'sync'` 意味着这个遍历不能推迟到微任务，会直接占用当前调用栈。一个几千条记录的列表，每次改一个字段都要全量走一遍，性能会明显下降。

因此严格模式只应该在开发环境开启：

```typescript
const store = createStore({
  strict: import.meta.env.DEV,
})
```

生产环境关掉之后，违规写入不会报错，但 devtools 也记录不到，问题会变成「数据莫名其妙变了」。这类 bug 的排查成本比性能损失高得多，所以团队规范里应该直接禁止在组件里写 `store.state.xxx = value`，靠代码评审而不是靠运行时兜底。

## modules 与 namespaced 的路径拼接

state 变大之后必须拆模块。Vuex 的模块是一个普通对象，结构与根 store 相同：

```typescript
const counter = {
  namespaced: true,
  state: () => ({ count: 0 }),
  getters: {
    double: (state) => state.count * 2,
  },
  mutations: {
    INCREMENT(state) {
      state.count++
    },
  },
  actions: {
    increment({ commit }) {
      commit('INCREMENT')
    },
  },
}

export const store = createStore({
  modules: { counter },
  actions: {
    async sync(_, id: number) {
      await fetch(`/api/toggle/${id}`, { method: 'POST' })
    },
  },
})
```

`namespaced: true` 决定了三件事。第一，mutation 的完整类型变成 `counter/INCREMENT`，组件里必须 `commit('counter/INCREMENT')`。第二，action 的完整类型变成 `counter/increment`，`dispatch('counter/increment')`。第三，getter 的访问路径变成 `store.getters['counter/double']`。

没有 `namespaced` 的模块，mutation 与 action 会注册到全局命名空间，两个模块定义同名 mutation 时后者覆盖前者，这是模块化里最容易踩的坑。判断标准很简单：只要模块会被复用或者可能重名，就必须开 `namespaced`。

模块内部的 action 提交本模块 mutation 时不用带前缀，Vuex 会自动补上当前模块的命名空间；跨模块提交必须写全路径，并且要在 `commit` 的第三个参数传 `{ root: true }`：

```typescript
actions: {
  async load({ commit, dispatch }) {
    const data = await dispatch('api/fetch', null, { root: true })
    commit('SET_DATA', data)
  },
}
```

漏掉 `{ root: true }`，Vuex 会在当前模块下找 `api/fetch`，找不到就静默失败，控制台只有一条 `unknown action type` 的提示。这是排查成本很高的一类问题，因为代码看起来完全正确。

## getter 的缓存与依赖

getter 的第二个参数是其他 getters，可以组合：

```typescript
getters: {
  doneTodos: (state) => state.todos.filter((t) => t.done),
  doneCount: (state, getters) => getters.doneTodos.length,
  donePercent: (state, getters) =>
    state.todos.length === 0 ? 0 : Math.round((getters.doneCount / state.todos.length) * 100),
}
```

getter 的返回值会被缓存，依赖不变时重复读取不会重算。这一点和 `computed` 一致，也是它区别于普通函数的地方。把 getter 写成 `getters: { list: (state) => () => state.todos.filter(...) }` 这种返回函数的形态，缓存就失效了，每次调用都重新过滤。需要传参时确实得这么写，但要清楚这是用缓存换灵活。

getter 里不能有副作用，也不能改 state。它的定位是派生视图，不是业务逻辑。把请求、`commit` 写进 getter，会形成「读一次触发一次写」的隐式链路，严格模式下直接报错。

## TypeScript 下的类型断链

`store.state.count` 推导不出来、`commit` 的参数没有提示，原因通常是泛型参数没传。Vuex 4 的类型是泛型驱动的：`createStore<RootState>(...)` 决定 `state` 的类型，`useStore()` 不传泛型拿到的就是 `any`；并没有全局 `State` 增强这回事：

```typescript
interface RootState {
  count: number
  loading: boolean
}

export const store = createStore<RootState>({
  state: () => ({ count: 0, loading: false }),
  // ...
})
```

在组件里拿到带类型的 store，要传同一个泛型：`const store = useStore<RootState>()`，或者用 `InjectionKey<Store<RootState>>` 注入。`commit('INCREMENT', step)` 的类型仍然是字符串字面量加 `any` 载荷，写错 mutation 名字编译期不报错——这才是 Vuex 相对 Pinia 的真实短板，而不是少了一段声明。

Pinia 在这件事上换了思路。store 是一个函数，`state` 是函数的返回值，`actions` 是普通方法，TypeScript 能直接推导出完整类型，也不需要为每个 mutation 写类型。这是 Pinia 在类型体验上更省心的现实理由之一，不只是「概念少」。

## Vuex 与 Pinia 的分层差异

| 维度 | Vuex 4 | Pinia |
|---|---|---|
| 核心概念 | state、getters、mutations、actions | state、getters、actions |
| 改状态 | 必须 `commit` mutation | action 里直接改，或直接改 store |
| 异步 | action 里 `commit` | action 本身就是 async 函数 |
| 模块 | `modules` 加 `namespaced` | 每个 `defineStore` 天然独立 |
| 类型 | `createStore<RootState>` 泛型驱动 | 自动推导 |
| devtools | mutation 粒度 | action 与 state 粒度 |
| 严格模式 | 有，靠深 watcher | 无，不需要 |

Pinia 砍掉 mutation 这一层，等于把「同步写入」与「异步编排」合并到 action 里。代价是失去了 mutation 粒度的变更记录，devtools 里看到的是 action 名而不是每次赋值；收益是少一层样板代码，TypeScript 体验完整。这个取舍在中小项目里明显划算，在大团队里要靠约定补回可追溯性。

新项目在 Vue 3 加组合式 API 下直接上 Pinia 是常见选择，Vuex 更多用于了解与维护存量项目；如果项目还在 Vue 2 加选项式 API，Vuex 仍然是唯一顺手的方案，因为 Pinia 的 `setup` 风格与选项式 API 的结合并不自然。

## API 速览

| API | 签名 | 说明 |
|---|---|---|
| `createStore` | `(options) => Store` | 创建 store，接收 state、getters、mutations、actions、modules |
| `store.state` | `Record<string, any>` | 根状态，只读约定 |
| `store.getters` | `Record<string, any>` | 派生值，带缓存 |
| `store.commit` | `(type: string, payload?, options?) => void` | 提交 mutation，同步 |
| `store.dispatch` | `(type: string, payload?) => Promise` | 触发 action，可异步 |
| `store.subscribe` | `(fn) => unsubscribe` | 订阅 mutation，做日志或持久化 |
| `store.watch` | `(getter, cb, options) => unsubscribe` | 监听状态片段 |
| `mapState` | `(namespace?, map) => Computed` | 把 state 映射成组件计算属性 |
| `mapMutations` | `(namespace?, map) => Methods` | 把 commit 映射成方法 |
| `strict` | `boolean` | 严格模式开关，仅开发环境开启 |

## Demo 简单示例

先看严格模式抓违规的写法。开启 `strict: true` 后，在组件里直接改 state：

```vue
<script setup lang="ts">
import { useStore } from 'vuex'

const store = useStore()

function wrong() {
  store.state.count++
}

function right() {
  store.commit('INCREMENT')
}
</script>

<template>
  <p>{{ store.state.count }}</p>
  <button @click="wrong">错误写法</button>
  <button @click="right">正确写法</button>
</template>
```

点「错误写法」，控制台立刻抛出 `do not mutate vuex store state outside mutation handlers.`，值其实已经改了，但这次变更没有对应的 mutation 记录，devtools 里看不到。点「正确写法」则一切正常。

再看一个带命名空间的完整模块，覆盖 getter、mutation、action 与跨模块调用：

```typescript
// store/modules/todo.ts
import type { Module } from 'vuex'
import type { RootState } from '../index'

export interface Todo {
  id: number
  title: string
  done: boolean
}

export const todo: Module<{ list: Todo[] }, RootState> = {
  namespaced: true,
  state: () => ({ list: [] }),
  getters: {
    doneCount: (state) => state.list.filter((t) => t.done).length,
  },
  mutations: {
    SET_LIST(state, list: Todo[]) {
      state.list = list
    },
    TOGGLE(state, id: number) {
      const item = state.list.find((t) => t.id === id)
      if (item) item.done = !item.done
    },
  },
  actions: {
    async load({ commit }) {
      const res = await fetch('/api/todos')
      commit('SET_LIST', await res.json())
    },
    async toggle({ commit, dispatch }, id: number) {
      commit('TOGGLE', id)
      await dispatch('sync', id, { root: true })
    },
  },
}
```

组件里这样用：

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'

const store = useStore()
const list = computed(() => store.state.todo.list)
const doneCount = computed(() => store.getters['todo/doneCount'])

function toggle(id: number) {
  store.dispatch('todo/toggle', id)
}
</script>
```

三个路径写法要记牢：state 走 `store.state.todo.list`，getter 走 `store.getters['todo/doneCount']`，action 走 `store.dispatch('todo/toggle')`。getter 用方括号是因为键名带斜杠，点号访问不合法。

## 项目难点与解决方案

### 难点一：异步 action 之间的竞态

**现状**：搜索框输入关键字触发 `dispatch('search')`，快速输入三次，列表最终显示的是第一次的结果。偶尔还会出现 loading 一直转不停。

**原因**：三个 action 并发执行，谁后返回谁覆盖 state，与发起顺序无关。`SET_LOADING` 也是共享状态，先返回的请求把它置 false，后返回的请求还在飞，界面已经显示「加载完成」。

**解法**：在 action 里维护请求序号，只接受最新一次的结果：

```typescript
let seq = 0
async search({ commit }, keyword: string) {
  const current = ++seq
  commit('SET_LOADING', true)
  const res = await fetch(`/api/search?q=${keyword}`)
  const data = await res.json()
  if (current !== seq) return
  commit('SET_RESULT', data)
  commit('SET_LOADING', false)
}
```

更彻底的做法是用 `AbortController` 取消上一次请求，既省流量也避免无意义的 JSON 解析。

### 难点二：严格模式拖慢大列表

**现状**：开发环境一切正常，切到预发环境后页面卡顿，滚动列表掉帧。排查发现 `strict` 在构建配置里被误开到了预发。

**原因**：严格模式对整棵 state 挂深 watcher，`flush: 'sync'` 同步执行。列表有一千条记录，每次改一个字段都要全量遍历比对，单次耗时从毫秒级涨到几十毫秒，滚动时每帧都触发，直接掉帧。

**解法**：`strict` 只在开发环境开启，用构建变量控制；state 里避免存放超大数组的深层次结构，列表数据用 `shallowRef` 思路管理，或者把大列表移出 Vuex，改由组件内部状态加接口缓存维护。

### 难点三：模块命名空间与类型声明不同步

**现状**：新增一个模块后，`dispatch('user/load')` 一直提示 unknown action type，检查模块文件确认写了 `namespaced: true`，注册也确认加了。

**原因**：模块注册在 `modules` 里用了简写 `{ user }`，但导出的是 `export default` 与具名导出混用，实际注册进去的是 `undefined`；或者模块内部 action 名与 `dispatch` 里的路径大小写不一致。Vuex 对未知 action 只打一条警告，不抛错，很容易被忽略。

**解法**：模块统一用具名导出，注册时显式写 `modules: { user: userModule }`；把 action 类型抽成常量或枚举，`dispatch` 与定义共用同一份字面量；在 CI 里加一条冒烟测试，挂载 store 后逐个 `dispatch` 关键 action，未知类型会暴露出来。

## 面试考点精讲

### 题目1：Vuex 为什么要求 mutation 必须是同步函数

**【标准答案】**
> 因为 mutation 是状态快照的唯一锚点，异步会让快照与变更记录错位，严格模式的同步断言也会失效。异步编排统一交给 action。

① **devtools 的时间旅行依赖同步快照**：每次 `commit` 后 devtools 记录一次状态快照。mutation 里若写 `setTimeout`，`commit` 返回时状态未变，快照是旧的；定时器触发后状态变了却没有对应记录，回放顺序全乱。

② **严格模式靠同步 watcher 断言**：Vuex 4 对内部状态挂 `deep: true`、`flush: 'sync'` 的 `watch`，回调里检查 `_committing` 标志。异步改状态时该标志已复位，直接抛 `do not mutate vuex store state outside mutation handlers.`。

③ **原子性无法保证**：一次异步流程包含「发起、等待、返回」多个状态变化，塞进一个 mutation 无法回滚到中间态，拆成多个 mutation 又失去原子性。收敛成「一次同步赋值一个 mutation」是唯一自洽的方案。

④ **取舍是把复杂度推到 action**：action 承担请求、重试、并发控制，mutation 只做纯赋值。代价是样板代码变多，收益是每次状态变化都可追溯。Pinia 砍掉 mutation 后，用 action 粒度记录变更，牺牲的是细粒度快照，换来的是更少的层级。

**【场景延伸】**
- 需要在 mutation 里做持久化。答：不要在 mutation 里写 `localStorage`，改用 `store.subscribe` 监听 mutation 提交后统一落盘，避免每次赋值都同步写磁盘。
- 需要记录变更日志做审计。答：用 `store.subscribe` 拿到 `type` 与 `payload`，配合时间戳写入日志队列，不要在 mutation 内部塞日志逻辑。

**【追问】**
- mutation 里调用接口行不行？答：不行，接口是异步的，`commit` 返回时数据还没到，严格模式会报错，devtools 也记不到后续变更。
- action 里可以直接改 state 吗？答：语法上可以，严格模式会抛错，而且这次变更不会被 devtools 记录，属于必须禁止的写法。

**【易错】** 把「mutation 必须同步」理解成「mutation 里不能有异步代码所以不能发请求」，进而把请求写进组件，绕过了 action 这一层。

### 题目2：严格模式是怎么实现的？为什么生产环境要关掉

**【标准答案】**
> 严格模式对 store 内部状态挂一个深度、同步的 watcher，靠 `_committing` 标志判断写入是否发生在 mutation 调用栈内，不在就断言失败。代价是全量深度比对，生产环境必须关闭。

① **检测点是「写入时机」而不是「写入者」**：Vuex 4 用 `watch(() => store._state.data, cb, { deep: true, flush: 'sync' })` 监听整棵状态树，回调断言 `store._committing` 为真。`_committing` 只在 `_withCommit` 包裹 mutation 执行期间置 true，所以它抓的是「改的时候在不在 mutation 里」。

② **深度遍历的成本随 state 规模线性增长**：`deep: true` 意味着每次变化都要递归比对整棵树，`flush: 'sync'` 意味着不能推迟到微任务批量处理。一千条记录的列表改一个字段，也要走完整棵树。

③ **同步 flush 会阻塞渲染**：普通 watcher 默认 `flush: 'pre'`，可以合并到一次更新里；严格模式的同步回调直接占用当前调用栈，滚动、拖拽这类高频写入场景会明显掉帧。

④ **生产环境关掉不等于可以随便写**：关掉只取消了检测，违规写入依旧让 devtools 失去记录、时间旅行失效。正确做法是用 `import.meta.env.DEV` 控制开关，同时用代码评审和 lint 规则禁止组件直接改 `store.state`。

**【场景延伸】**
- 团队想在预发环境也开严格模式做验收。答：不建议，预发通常用生产构建，性能特征与线上一致才有意义，严格模式会掩盖真实的帧率表现，改为在测试环境用单测覆盖写入路径。
- state 里有十万条数据的表格。答：把大列表移出 Vuex，用组件内状态加接口缓存，Vuex 只存筛选条件与分页信息，从根上避免深度比对。

**【追问】**
- 严格模式能抓到数组 `push` 吗？答：能，数组的变更方法会触发响应式 set，watcher 照样执行，只要不在 mutation 里就会报错。
- 关掉严格模式后违规写入有什么后果？答：不报错，但这次变更没有 mutation 记录，devtools 看不到，时间旅行回放会跳过它，排查时表现为数据与记录不一致。

**【易错】** 以为严格模式能拦住所有直接赋值。它只在非生产构建里生效；发现越界写入时抛错但不会回滚（值已改）；被 `Object.freeze` 的对象本来就不会触发 watcher，检测不到。

### 题目3：Vuex 的 modules 与 namespaced 是怎么工作的？跨模块调用要注意什么

**【标准答案】**
> 模块是把一棵大 state 拆成多棵子树的机制，`namespaced: true` 把模块内的 mutation、action、getter 加上模块前缀。跨模块调用必须写全路径并在 `commit` 或 `dispatch` 的选项里传 `{ root: true }`。

① **注册时按 key 挂载**：`modules: { counter }` 里的 key 决定 state 的访问路径 `store.state.counter`，与模块文件内部的 `state` 无关。模块的 state 建议写成函数（工厂）；同一份 options 复用于多个 store 或 SSR 时必须写成函数，否则会共享引用。

② **命名空间影响三类 API**：开启后 mutation 类型变成 `counter/INCREMENT`，action 变成 `counter/increment`，getter 变成 `store.getters['counter/double']`。模块内部提交本模块 mutation 不用带前缀，Vuex 依赖当前执行的 action 上下文补全。

③ **跨模块必须显式声明 root**：`dispatch('api/fetch', payload, { root: true })` 告诉 Vuex 从根命名空间查找，漏掉这个参数会在当前模块下找，找不到只打警告不抛错，表现为「代码没错但没执行」。

④ **不开命名空间的代价是命名冲突**：两个模块定义同名 mutation，后注册的覆盖先注册的，且不会有任何提示。模块只要超过一个，就应该默认开 `namespaced`，这是成本最低的防御。

**【场景延伸】**
- 一个 action 要同时改两个模块的状态。答：在根级定义一个协调 action，内部 `dispatch` 两个模块的 action 并传 `{ root: true }`，不要让模块之间互相直接引用。
- 需要按模块动态注册。答：用 `store.registerModule('user', userModule)`，卸载时 `unregisterModule`，适合微前端子应用挂载场景，注意重复注册会覆盖。

**【追问】**
- 模块里的 getter 能访问根 state 吗？答：能，getter 的第三个参数是 rootState，第四个是 rootGetters，通过它们读根级数据，不要用 `this`。
- 模块 state 写成对象而不是函数会怎样？答：单实例项目里可用，不报错也不告警；但同一份 options 用于多个 store 实例或 SSR 时会共享同一份 state，造成请求间状态污染，所以那些场景必须写成函数。

**【易错】** 在模块 action 里 `commit('INCREMENT')` 却忘了本模块开了 `namespaced`，实际提交的是全局类型，命名空间下并不存在，表现为静默无效。

## 参考文档

- Vuex 4 官方文档，开始：https://vuex.vuejs.org/zh/guide/
- Vuex 4 官方文档，Mutation：https://vuex.vuejs.org/zh/guide/mutations.html
- Vuex 4 官方文档，Action：https://vuex.vuejs.org/zh/guide/actions.html
- Vuex 4 官方文档，Module：https://vuex.vuejs.org/zh/guide/modules.html
- Vuex 4 官方文档，严格模式：https://vuex.vuejs.org/zh/guide/strict.html
- Vuex 源码，store 与严格模式实现：https://github.com/vuejs/vuex/blob/main/src/store.js
- Pinia 官方文档，与 Vuex 的对比：https://pinia.vuejs.org/zh/getting-started.html

## 总结

Vuex 的价值在于把「改状态」收敛成一条通道：组件 `commit` 或 `dispatch`，action 编排异步，mutation 同步赋值，state 触发视图。四层各管一件事，任何一层越界都会破坏可追溯性。

mutation 必须同步，不是为了规范好看，而是因为 devtools 的快照、严格模式的 `_committing` 断言、状态变更的原子性都建立在「一次 commit 一次同步赋值」上。严格模式用深度同步 watcher 实现，抓的是写入时机，代价是全量比对，只能留在开发环境。

模块化把大 state 拆开，`namespaced` 用前缀隔离三类 API，跨模块调用必须带 `{ root: true }`。这套机制在 Vue 3 项目里已经逐步被 Pinia 取代，但理解它仍然是理解「单向数据流」的最好样本：Pinia 砍掉的只是 mutation 这一层，通道本身没有变。

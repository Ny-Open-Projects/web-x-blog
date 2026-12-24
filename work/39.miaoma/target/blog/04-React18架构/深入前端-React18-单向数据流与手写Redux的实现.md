# 深入前端: React18-单向数据流与手写 Redux 的实现

> 本文围绕 React 状态管理方案，剖析 Redux 的核心设计：单一状态树、纯函数 reducer、immutable 特性、单向数据流与 middleware 增强机制。逐行手写一个包含 `createStore` / `combineReducers` / `compose` / 中间件链的最小 Redux，并对比 Zustand 的细粒度订阅与 immer 的 Proxy 写入追踪和结构共享。所有代码均可运行验证。

## 纲要

- Redux 的核心概念
  - 单一状态树（`store`）
  - 纯函数 `reducer` 与 `immutable`
  - 动作 `action` 与单向数据流
  - 中间件 `middleware` 增强
- 手写 Redux
  - `createStore`：状态容器与订阅机制
  - `combineReducers`：分治 reducer
  - `compose`：函数组合
  - `applyMiddleware`：中间件链
- 状态管理方案对比
  - Redux / Zustand / Jotai 的设计差异
  - 细粒度订阅（`useStore` API / `use selector`）
  - immer 的 Proxy 写入追踪与结构共享
- 性能优化方向
  - `React.memo` / 组件拆分 / 批量更新
  - 避免过深嵌套 / 细粒度更新
- API 速览 / 完整 Demo / 难点 / 参考文档

## Redux 的核心设计

Redux 的核心概念可以归纳为四组：单一状态树、纯函数 reducer、action、middleware。这四者共同构成单向数据流。

### 单一状态树

整个应用的状态集中在一棵状态树（`store`）里，它是整份应用状态的唯一权威来源。

单一状态树的价值在于：

- **可预测**：任意时刻只有一份权威状态，不存在多份状态不同步。
- **可调试**：状态变化集中，配合 DevTools 可以回放每一次变更（Redux DevTools 与主流状态库都提供了对应的 DevTools 支持）。
- **可持久化**：整棵树序列化即可保存/恢复。

### 纯函数 reducer 与 immutable

reducer 必须是纯函数，这正是函数式编程里「相同输入得到相同输出」的约束在状态管理上的落地，也是 immutable 特性的来源。

reducer 的签名是一个纯函数：

```typescript
type Reducer<S, A> = (state: S | undefined, action: A) => S
```

纯函数的两个约束：

1. **相同输入必得相同输出**：`(state, action)` 确定，返回的 `newState` 必然确定。
2. **无副作用**：不修改入参 `state`，不调用外部 API，不产生随机值。

这就是 immutable 的由来，reducer 永不修改原状态，而是返回新对象：

```javascript
// 错误：直接修改原 state（非纯函数）
function reducerBad(state, action) {
  state.count += 1        // 修改了入参！
  return state
}

// 正确：返回新对象（immutable）
function reducer(state = { count: 0 }, action) {
  switch (action.type) {
    case 'INCREMENT':
      return { ...state, count: state.count + 1 } // 新对象
    default:
      return state
  }
}
```

immutable 是 React 状态更新的基石，React 通过引用比较（`Object.is`）判断状态是否变化。如果直接修改原对象，引用不变，组件不会重新渲染。

### action 与单向数据流

Redux 是单向数据流，视图通过派发 action 触发变更。单向数据流的完整闭环：

```mermaid
flowchart LR
    A[UI 组件] -->|dispatch action| B[Store]
    B -->|调用| C[Reducer 纯函数]
    C -->|返回新 state| B
    B -->|通知订阅者| A
```

数据只能沿一个方向流动：组件 `dispatch` action → store 调用 reducer → 产出新 state → store 通知视图更新。视图不能直接改状态，必须通过 action 这个「唯一入口」。

### middleware 增强

middleware 用来增强状态处理的过程：它在 `dispatch` 与 reducer 之间插入一层，承载日志、异步、埋点等横切逻辑：

```mermaid
flowchart LR
    A[dispatch action] --> B[middleware1]
    B --> C[middleware2]
    C --> D[Reducer]
    D --> E[new state]
```

## 手写 Redux：从 createStore 到中间件链

手写 Redux 最核心的实现，会关联到函数式编程里的 `compose` 函数。下面逐层实现。

### createStore：状态容器与订阅

```javascript
function createStore(reducer, preloadedState, enhancer) {
  // 若有 enhancer，用增强器包装 createStore
  if (typeof enhancer === 'function') {
    return enhancer(createStore)(reducer, preloadedState)
  }

  let currentState = preloadedState
  let currentListeners = []

  function getState() {
    return currentState
  }

  function dispatch(action) {
    currentState = reducer(currentState, action) // 唯一改动状态的入口
    currentListeners.forEach(listener => listener())
    return action
  }

  function subscribe(listener) {
    currentListeners.push(listener)
    // 返回取消订阅函数
    return () => {
      currentListeners = currentListeners.filter(l => l !== listener)
    }
  }

  // 初始化：用一段特殊 action 触发 reducer 返回初始状态
  dispatch({ type: '@@redux/INIT' })

  return { getState, dispatch, subscribe }
}
```

核心只有三个闭包方法：`getState` 读、`dispatch` 写、`subscribe` 订阅。`dispatch` 是唯一能改动状态的地方，它调用 reducer 得到新状态后通知所有订阅者。

### combineReducers：分治

大型应用把 reducer 按领域拆分，`combineReducers` 把它们合并成一个根 reducer：

```javascript
function combineReducers(reducers) {
  const keys = Object.keys(reducers)
  return function combination(state = {}, action) {
    const nextState = {}
    let changed = false
    keys.forEach(key => {
      const prevStateForKey = state[key]
      const nextStateForKey = reducers[key](prevStateForKey, action)
      nextState[key] = nextStateForKey
      if (nextStateForKey !== prevStateForKey) changed = true
    })
    return changed ? nextState : state
  }
}
```

它逐个调用子 reducer，只有当某个子状态引用变化时才返回新根对象，这是避免无意义重渲染的关键优化。

### compose：函数组合

`compose` 来自函数式编程，签名是 `function compose(...funcs)`。它把多个函数从右到左组合：

```javascript
function compose(...funcs) {
  if (funcs.length === 0) return arg => arg
  if (funcs.length === 1) return funcs[0]
  return funcs.reduce((a, b) => (...args) => a(b(...args)))
}

// compose(f, g, h)(x) === f(g(h(x)))
```

### applyMiddleware：中间件链

middleware 的签名是一个柯里化函数：`store => next => action => {...}`。

```javascript
function applyMiddleware(...middlewares) {
  return createStore => (reducer, preloadedState) => {
    const store = createStore(reducer, preloadedState)
    let dispatch = () => { throw new Error('Dispatching during construction is forbidden') }

    const middlewareAPI = {
      getState: store.getState,
      dispatch: (...args) => dispatch(...args),
    }
    // 给每个 middleware 注入 getState / dispatch
    const chain = middlewares.map(middleware => middleware(middlewareAPI))
    // 组合成一条 dispatch 链
    dispatch = compose(...chain)(store.dispatch)

    return { ...store, dispatch }
  }
}
```

一个日志中间件示例：

```javascript
const logger = store => next => action => {
  console.log('dispatching', action)
  const result = next(action)
  console.log('next state', store.getState())
  return result
}

const store = createStore(reducer, undefined, applyMiddleware(logger))
```

## 状态管理方案对比

主流方案可分为三类：Redux（集中式）、Zustand（轻量集中式）、Jotai（原子状态，类似 Recoil 的原子状态管理）。

| 方案 | 设计理念 | 状态组织 | 更新粒度 | 适用场景 |
|---|---|---|---|---|
| Redux | 单一状态树 + 纯 reducer | 集中式大树 | store 层整树通知；组件层可 `useSelector` 细粒度选择 | 大型复杂应用、需要时间旅行调试 |
| Zustand | 轻量集中式 + hooks | 多个小 store | 细粒度（selector 订阅） | 中小型应用、追求简洁 |
| Jotai | 原子状态（类似 Recoil） | 离散的 atom | 原子级 | 状态分散、按需组合 |

### 细粒度订阅：Zustand 的 selector

Redux 在老版本里性能受诟病，原因是对整个大对象做整体操作、缺少细粒度订阅。Zustand 给出的方案是 `useStore` selector，能够细粒度地订阅状态切片。

Zustand 通过 selector 只订阅状态的一部分，只有该部分变化时才重渲染：

```javascript
import { create } from 'zustand'

const useStore = create(set => ({
  count: 0,
  user: { name: 'Alice' },
  increment: () => set(state => ({ count: state.count + 1 })),
}))

// 只订阅 count：user 变化不会触发此处重渲染
const count = useStore(state => state.count)
```

### immer：基于 Proxy 的写入追踪

immer 与 Vue 3 的响应式都借用了 Proxy，但目的不同：immer 追踪草稿的写入路径，Vue 3 记录读写依赖。具体到 immer，它用 Proxy 拦截对 draft 的修改，只标记真正改动的路径，生成结构共享的新对象：

```javascript
import { produce } from 'immer'

const base = { count: 0, user: { name: 'Alice', age: 20 } }
const next = produce(base, draft => {
  draft.user.age = 21   // 只改 age
})
// base.user.name === next.user.name （引用相同，结构共享）
// base.user.age  = 20, next.user.age = 21
// base !== next，但未被修改的分支引用复用
```

两者都用 Proxy 拦截读写，但目的不同：immer 记录写入路径、生成结构共享的新对象，Vue 3 记录读写依赖并触发更新。React 生态用 immer 写 reducer，Vue 生态用 Proxy 做响应式，只是借了同一种语言能力，底层机制并不一致。

## 性能优化方向

常见的优化方向可以列出七个：React.memo 包裹、组件拆分、React Context 优化、Redux 批量更新、避免过深组件嵌套、合适的状态管理、细粒度更新。归纳为三类：

1. **减少更新触发**：`React.memo` 包裹组件、避免不必要的状态更新。
2. **缩小更新范围**：组件拆分、细粒度订阅（Zustand selector）、避免过深嵌套。
3. **优化更新机制**：批量更新（React 18 自动批处理）、合适的状态管理方案、immer 结构共享。

## API 速览（API Overview）

### `createStore`

- **所属库**：`redux`（本文手写版同名）
- **签名**：`createStore(reducer, preloadedState?, enhancer?): Store`
- **返回**：`{ getState, dispatch, subscribe }`
- **参数**：`reducer` 为状态规约函数；`enhancer` 为增强器（如 `applyMiddleware`）

```javascript
const store = createStore(reducer)
store.subscribe(() => console.log(store.getState()))
store.dispatch({ type: 'INCREMENT' })
```

### `combineReducers`

- **所属库**：`redux`
- **签名**：`combineReducers(reducers: Record<string, Reducer>): Reducer`
- **返回**：根 reducer
- **说明**：每个子 reducer 管理状态树的一个键

```javascript
const rootReducer = combineReducers({ count: countReducer, user: userReducer })
```

### `compose`

- **所属库**：`redux`
- **签名**：`compose(...funcs): Function`
- **返回**：组合后的函数，从右到左执行
- **说明**：`compose(f, g, h)(x) === f(g(h(x)))`

```javascript
const enhanced = compose(fetchMiddleware, loggerMiddleware)
```

### `applyMiddleware`

- **所属库**：`redux`
- **签名**：`applyMiddleware(...middlewares): StoreEnhancer`
- **返回**：store 增强器
- **说明**：middleware 签名为 `store => next => action => result`

```javascript
const store = createStore(reducer, undefined, applyMiddleware(thunk, logger))
```

本文的精简版 `createStore` 只认第三个参数为 enhancer，所以要显式传 `undefined` 占位；真实 Redux 支持 `createStore(reducer, enhancer)` 的双参简写，因为它对参数做了重载判断。

### `useStore`（Zustand）

- **所属库**：`zustand`
- **签名**：`useStore(selector?): State`
- **返回**：selector 选中的状态切片
- **说明**：传入 selector 实现细粒度订阅

```javascript
const count = useStore(state => state.count)
```

## Demo 简单示例（Complete Demo）

提供一个**完整可运行**的手写 Redux：包含 `createStore` / `combineReducers` / `compose` / `applyMiddleware`，配一个日志中间件与异步 thunk 中间件。

### 运行说明

保存为 `redux-demo.html`，浏览器直接打开，F12 看控制台输出。零依赖，纯 JavaScript。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>Minimal Redux</title></head>
<body>
  <h2>手写 Redux（打开控制台看输出）</h2>
  <script>
    // ---------- compose ----------
    function compose(...funcs) {
      if (funcs.length === 0) return arg => arg
      if (funcs.length === 1) return funcs[0]
      return funcs.reduce((a, b) => (...args) => a(b(...args)))
    }

    // ---------- createStore ----------
    function createStore(reducer, preloadedState, enhancer) {
      if (typeof enhancer === 'function') {
        return enhancer(createStore)(reducer, preloadedState)
      }
      let currentState = preloadedState
      let listeners = []
      const getState = () => currentState
      function dispatch(action) {
        currentState = reducer(currentState, action)
        listeners.forEach(l => l())
        return action
      }
      function subscribe(listener) {
        listeners.push(listener)
        return () => { listeners = listeners.filter(l => l !== listener) }
      }
      dispatch({ type: '@@redux/INIT' })
      return { getState, dispatch, subscribe }
    }

    // ---------- combineReducers ----------
    function combineReducers(reducers) {
      const keys = Object.keys(reducers)
      return (state = {}, action) => {
        let changed = false
        const next = {}
        keys.forEach(k => {
          const prev = state[k]
          const cur = reducers[k](prev, action)
          next[k] = cur
          if (cur !== prev) changed = true
        })
        return changed ? next : state
      }
    }

    // ---------- applyMiddleware ----------
    function applyMiddleware(...middlewares) {
      return createStore => (reducer, preloaded) => {
        const store = createStore(reducer, preloaded)
        let dispatch = () => { throw new Error('forbidden during construction') }
        const api = { getState: store.getState, dispatch: (...a) => dispatch(...a) }
        const chain = middlewares.map(m => m(api))
        dispatch = compose(...chain)(store.dispatch)
        return { ...store, dispatch }
      }
    }

    // ---------- 中间件 ----------
    const logger = store => next => action => {
      console.log('[logger] dispatching:', action.type)
      const r = next(action)
      console.log('[logger] next state:', JSON.stringify(store.getState()))
      return r
    }
    // 简易 thunk：允许 dispatch 一个函数
    const thunk = store => next => action => {
      if (typeof action === 'function') return action(store.dispatch, store.getState)
      return next(action)
    }

    // ---------- reducers ----------
    function countReducer(state = 0, action) {
      switch (action.type) {
        case 'INC': return state + 1
        case 'ADD': return state + action.payload
        default: return state
      }
    }
    function userReducer(state = { name: 'Alice' }, action) {
      switch (action.type) {
        case 'RENAME': return { ...state, name: action.payload }
        default: return state
      }
    }

    // ---------- 组装 ----------
    const rootReducer = combineReducers({ count: countReducer, user: userReducer })
    const store = createStore(rootReducer, undefined, applyMiddleware(thunk, logger))

    store.subscribe(() => console.log('[subscribe] state changed'))
    console.log('init:', JSON.stringify(store.getState()))

    store.dispatch({ type: 'INC' })
    store.dispatch({ type: 'ADD', payload: 5 })
    store.dispatch({ type: 'RENAME', payload: 'Bob' })
    // 异步 thunk：延迟 dispatch
    store.dispatch((dispatch) => setTimeout(() => dispatch({ type: 'INC' }), 100))
  </script>
</body>
</html>
```

### 代码说明

- `createStore` 用闭包维护 `currentState` 与 `listeners`，`dispatch` 是唯一写入口。
- `combineReducers` 逐个调用子 reducer，通过引用比较决定是否返回新根对象。
- `applyMiddleware` 给每个中间件注入 `getState`/`dispatch`，再用 `compose` 串成链。
- `thunk` 中间件让 `dispatch` 可接受函数，实现异步 action；`logger` 打印每次变更。

### 技术点总结

- 单一状态树与纯函数 reducer 保证可预测性
- 单向数据流：dispatch → reducer → new state → 通知视图
- middleware 链用 `compose` 实现，`store => next => action` 柯里化签名
- thunk 模式处理异步 action

## 项目难点与解决方案

### 核心难点

如何在保证状态可预测（纯函数、immutable）的同时，支持异步逻辑、副作用与横切关注点（日志、埋点），又不破坏单向数据流？

### 解决方案

- **middleware 机制**：在 dispatch 与 reducer 之间插入可组合的中间件链，异步（thunk/saga）、日志、埋点都作为中间件存在，不污染 reducer 的纯函数性。
- **immutable 更新**：reducer 返回新对象而非修改入参，使引用比较与结构共享成为可能。
- **细粒度订阅**：Zustand selector / immer 的 Proxy 写入追踪与结构共享，缩小更新范围，缓解 Redux 大状态树的性能问题。

### 广度

以 Redux / Zustand / Jotai 为主，Recoil 作为原子状态的类比出现，涉及函数式编程（纯函数、compose）、React 渲染优化（memo、批量更新）、Proxy 机制（immer 的写入追踪、Vue 3 的依赖追踪）多个领域。

### 深度

深入到手写实现层面：`createStore` 的闭包状态、`combineReducers` 的引用比较、`applyMiddleware` 的函数组合，以及 immer 与 Vue 3 响应式各自用 Proxy 的不同机制。

### 复杂度

- **时间复杂度**：`dispatch` O(reducer 数 + listener 数)；`combineReducers` 遍历所有子 reducer。
- **工程复杂度**：中间件顺序、异步竞态、大状态树的性能优化是工程落地的主要难点。

## 面试考点精讲

### 题目一：Redux 为什么要求 reducer 是纯函数？在 reducer 里直接 `state.count++` 会发生什么

**【标准答案】**

> 因为 reducer 承担「新状态 = 纯函数(旧状态, action)」这个可重放前提；直接自增只改了原对象，引用没变，React 判不出变化。

① **纯函数的两条约束**：相同 `(state, action)` 必得相同输出；不修改入参、不调外部接口、不产生随机值。两条缺一条，回放就不可信。

② **直接自增的后果**：`state.count += 1` 改的是原对象，返回的还是同一个引用。React 用 `Object.is` 比较新旧 state，引用相同就跳过渲染，界面停在旧值上，而且这个问题在 DevTools 里也看不出来。

③ **正确写法**：返回新对象，把改动放进新引用里。变了引用，订阅者才会被通知，组件才会重渲染。

④ **取舍**：纯函数换来可回放、可序列化、可测试三件事，代价是每次更新要复制路径上的对象。深树复制成本靠结构共享和 immer 摊薄，但不能因此就退回可变写法，因为引用比较是整套机制的地基。

**【机制串联】**

`dispatch` → reducer 返回新引用 → store 通知订阅者 → React 比较引用不相等 → 重渲染 → 整棵状态树可序列化，同一串 action 可重放出同一状态。

**【场景延伸】**

- 如果嵌套很深，手写对象展开很痛苦。答：用 immer 的 `produce`，写法像直接改对象，产出的仍是结构共享的新对象。
- 如果确实需要外部数据。答：放到中间件里取，再以 action 形式派发进来，reducer 保持纯。

**【追问】**

- 为什么说纯函数让时间旅行调试成立？答：同一串 action 从初始状态重放必得同一结果，中间没有随机值与副作用干扰。
- 引用比较是深比较吗？答：不是，`Object.is` 只看引用，所以「没变化必须返回原引用」是硬纪律。

**【易错】** 只背「reducer 要纯」，说不出引用不变导致不渲染这条因果链，一追问就答成风格偏好。

### 题目二：`applyMiddleware` 为什么用 `store => next => action` 这种三层柯里化？中间件链的执行顺序是怎样的

**【标准答案】**

> 三层是三次注入：先拿 store，再拿 next，最后拿 action。只有拆成三次，才能在运行时注入 api 并用 `compose` 串成链。

① **第一层**：`store =>` 接收 `middlewareAPI`，里面是 `getState` 和包装过的 `dispatch`，让中间件能读状态也能再派发。

② **第二层**：`next =>` 接收链上的下一个分发函数，链尾就是原生 `store.dispatch`。中间件调 `next(action)` 才会往下走。

③ **第三层**：`action =>` 是真正的调用点，日志、异步、埋点都是在这里前后插逻辑。

④ **顺序与边界**：`compose` 从右到左组合，写在数组前面的中间件处在最外层、最先收到 action。thunk 是通过注入的 `dispatch`（也就是整条链）再派发后续 action，所以 logger 无论在外层还是内层，都不会漏掉 thunk 之后派发的普通 action。两种顺序的差别只在：logger 放数组最后（最内层）只记录普通 action；放最外层会额外记录 thunk 函数本身。顺序写反不会报错，也不会静默丢日志。

**【机制串联】**

`createStore(reducer, preloaded, enhancer)` 命中 enhancer 分支 → `enhancer(createStore)` 返回新的建店函数 → 每个中间件用 api 实例化 → `compose` 串成一条 dispatch 链 → 覆盖 `store.dispatch` → 派发时逐层进出。

**【场景延伸】**

- 如果中间件里想阻断某个 action。答：不调 `next` 直接返回，链就断了，后面的中间件与 reducer 都收不到。
- 如果要在中间件里读最新状态。答：用注入的 `getState`，不要缓存外部变量，状态每次都是新的。

**【追问】**

- 连续调两次 `next(action)` 会怎样？答：reducer 跑两遍，状态被应用两次，日志也重复，这是明确禁止的写法。
- 为什么 `dispatch` 要包一层 `(...args) => dispatch(...args)`？答：闭包捕获的是变量而不是当时的值，包装后中间件里调到的始终是最新的 dispatch。

**【易错】** 以为中间件数组的顺序就是执行顺序。`compose` 从右到左，数组第一个在最外层、最先收到 action，数组最后一个在最内层、最后包住 reducer。记反顺序不会漏日志，只会多记一条 thunk 函数 action。

### 题目三：Redux 大状态树性能差，Zustand selector 和 immer 分别怎么解决？两者底层机制有什么同源之处

**【标准答案】**

> 一个管订阅维度，一个管更新维度：selector 缩小谁会被通知，immer 只复制被改的那条路径，两者可叠加不能互相替代。

① **Redux 的问题所在**：单一状态树是整树通知，任何一次 `dispatch` 都可能让所有订阅者重算，大对象上做整体操作尤其昂贵。

② **selector 的作用**：只订阅状态的一部分，未选中的字段变化不触发该组件重渲染。它解决的是「谁需要知道这次变化」。

③ **immer 的作用**：`produce` 用 Proxy 拦截 draft 的读写，只标记真正被改动的路径，未改分支复用引用。它解决的是「对象怎么高效地变成新对象」。

④ **边界**：两者同源但不替代。immer 的 draft 是一次性的，`produce` 结束后即被撤销，不能留到下一次渲染再用；selector 也不解决树本身太大，只减少无谓通知。

**【机制串联】**

读 draft 属性 → Proxy 记录访问 → 写属性 → 标记改动路径 → `produce` 结束按路径复制生成新对象 → 未改分支共享引用 → React 引用比较只让相关组件更新。

**【场景延伸】**

- 如果 selector 每次返回一个新对象。答：引用每次都变，浅比较失效，组件照样每次重渲染，要返回原始字段或换成浅比较用法。
- 如果 reducer 里要改深层嵌套字段。答：用 `produce` 包住 reducer，写法像可变，产出不可变。

**【追问】**

- immer 是不是深拷贝？答：不是，只复制被修改的路径，其余分支引用复用，未改部分内存不增加。
- draft 为什么不能留到下一次渲染？答：它依附于这一次 `produce` 的事务，结束后 Proxy 已撤销，再访问直接抛错。

**【易错】** 把 immer 当成深拷贝，或者以为 selector 能解决状态树过大的根本问题，两者都说错了机制层。

### 题目四：`combineReducers` 里为什么要用 `changed` 标志做引用比较，不判会怎样

**【标准答案】**

> 因为根 reducer 若每次 dispatch 都返回新对象，整棵树引用必变，所有订阅者都被判脏；`changed` 把「无变化」收敛回原引用。

① **逐个子 reducer 调用**：遍历所有 key，先取 `state[key]` 再调对应子 reducer，拿到的新值与旧值就是比较的依据。

② **引用比较判脏**：只有 `nextStateForKey !== prevStateForKey` 才置 `changed`，任一子状态变了才返回新根对象，否则原样返回旧 `state`。

③ **收益**：某个 action 与所有子 reducer 都无关时，根引用不变，订阅者全部跳过，整树通知的代价才不至于每次都落到每个组件上。

④ **边界**：它只认引用变化。如果子 reducer 内部改了原对象再返回，比较立刻失效，等于把优化关掉。所以 immutable 是这条优化的前提，不能反过来靠它兜住可变写法。

**【机制串联】**

`dispatch` → `combination` 遍历子 reducer → 逐 key 比较引用 → 全部相等返回旧 `state` → 有变化返回新对象 → 订阅者按引用判断是否更新。

**【场景延伸】**

- 如果某个 action 只有无关模块会处理。答：`changed` 为 false，整树引用不变，所有订阅者直接跳过。
- 如果子 reducer 返回展开后的同内容对象。答：引用变了就被判脏，多出一次无意义重渲染，所以「没变化返回原引用」是纪律不是优化。

**【追问】**

- 为什么不用深比较代替引用比较？答：深比较的代价与树规模成正比，引用比较是常数时间，整树通知下这个差距会被放大。
- 某个 key 首次出现会怎样？答：`prev` 是 undefined，子 reducer 走默认值，必然被判为 changed。

**【易错】** 以为 `combineReducers` 只是把多个 reducer 拼起来，漏掉 `changed` 这层短路，答不出它为什么能省重渲染。

## 参考文档

| 技术点 | 说明 | 链接 |
|---|---|---|
| `Redux` | 官方文档 | [Redux 官方文档](https://redux.js.org/) |
| `createStore` | 创建状态容器 | [createStore API](https://redux.js.org/api/createstore) |
| `combineReducers` | 合并 reducer | [combineReducers API](https://redux.js.org/api/combinereducers) |
| `applyMiddleware` | 中间件增强 | [applyMiddleware API](https://redux.js.org/api/applymiddleware) |
| `compose` | 函数组合工具 | [compose API](https://redux.js.org/api/compose) |
| `Zustand` | 轻量状态管理 | [Zustand 文档](https://zustand.docs.pmnd.rs/) |
| `Jotai` | 原子状态管理 | [Jotai 文档](https://jotai.org/) |
| `immer` | 不可变数据结构 | [immer 文档](https://immerjs.github.io/immer/) |
| `useReducer` | React 内置状态规约 | [useReducer API](https://react.dev/reference/react/useReducer) |

## 总结

本文围绕 Redux 的单向数据流与手写实现，系统梳理了 React 状态管理的核心机制。技术栈要点总结如下：

- **单一状态树**：整份应用状态集中在一棵 store 中，带来可预测、可调试、可持久化的收益。
- **纯函数 reducer**：`(state, action) => newState` 的纯函数，保证相同输入得到相同输出，是 immutable 的基础。
- **immutable**：reducer 返回新对象而非修改入参，使 React 的引用比较能正确触发更新。
- **单向数据流**：dispatch → reducer → new state → 视图，视图不能直接改状态，action 是唯一入口。
- **middleware**：`store => next => action` 的柯里化签名，用 `compose` 串成链，承载异步（thunk）与横切逻辑（logger）。
- **手写核心**：`createStore`（闭包状态）、`combineReducers`（引用比较分治）、`compose`（函数组合）、`applyMiddleware`（中间件链）。
- **方案对比**：Redux（集中大树、store 层整树通知但组件层可 selector 选择）、Zustand（小 store、selector 细粒度）、Jotai（原子状态）；immer 用 Proxy 实现结构共享，Vue 3 用 Proxy 做依赖追踪，两者目的不同。
- **性能优化**：`React.memo`、组件拆分、批量更新、细粒度订阅、避免过深嵌套。

# 深入前端: React18-路由历史模式与手写 Router 的实现

> 本文围绕 React Router 的三种历史模式（`Browser` / `Hash` / `Memory`）、路由到渲染的映射机制、以及手写 Router 的三个核心环节：历史记录栈管理、路由变更监听、Hooks 封装（`useNavigate` / `useLocation`）。并对比 TanStack Router 的类型安全设计。文中的完整 Demo 可直接在浏览器里运行验证。

## 纲要

- 路由系统的职责
  - URL 与视图的映射
  - 历史记录栈管理
  - 路由变更监听
- 三种历史模式
  - `Browser History`：`pushState` / `popstate`
  - `Hash History`：锚点 + `hashchange`
  - `Memory History`：内存栈（非浏览器环境）
  - 模式对比与选型
- 手写 Router
  - `createBrowserRouter` + `RouterProvider`
  - `useLocation`：订阅路径变化
  - `useNavigate`：封装 `history.push`
  - 路由匹配：`matchRoutes`
- 方案对比
  - React Router v6 的 API 设计
  - TanStack Router 的类型安全
  - `react-router-dom` 与 `react-router-native` 的分层
- API 速览 / 完整 Demo / 难点 / 参考文档

## 路由系统的职责

路由的核心关注点可以归纳为三个方面：`"路由值到渲染的映射，然后路由变更的监听"`，以及手写时`"重点去关注一下路由怎么处理历史记录栈"`。扩展为三个职责：

1. **URL → 视图映射**：根据当前路径决定渲染哪个组件。
2. **历史记录管理**：维护浏览历史栈，支持前进/后退。
3. **变更监听**：URL 变化时通知 React 重新渲染。

```mermaid
flowchart LR
    A[用户操作: 点击链接/前进后退] --> B[History 改变 URL]
    B --> C[Router 监听变更]
    C --> D[匹配路由 matchRoutes]
    D --> E[更新 React 状态]
    E --> F[渲染对应组件]
```

路由库本质是一个**状态管理器**：它把 URL 当作状态源，URL 变化驱动 React 重新渲染。理解了这一点，手写 Router 就是把「URL 状态」接入 React 的订阅机制。

## 三种历史模式

三种历史模式是：`"Browser History、Hash History 和 Memory History"`，一个常见结论是 `"哈希 Router 已经极力不推荐使用"`。

### Browser History

利用 HTML5 History API：`history.pushState` 改变 URL（不刷新页面），`popstate` 事件监听浏览器前进/后退。

```javascript
// Browser History 核心
function navigate(to) {
  history.pushState(null, '', to)   // 改变 URL，不刷新页面，并新增一条历史记录
  notifyListeners()                 // 通知 Router
}
window.addEventListener('popstate', notifyListeners) // 监听前进/后退
```

优点：URL 干净（`/user/123`），符合传统路径语义。缺点：需要服务端配置 fallback，直接访问 `/user/123` 时服务器要返回 `index.html`，否则 404。

### Hash History

用 URL 的 hash 部分（`#/user/123`）表示路由，通过 `hashchange` 事件监听。

```javascript
function navigate(to) {
  window.location.hash = to         // 改变 hash，不触发页面刷新
}
window.addEventListener('hashchange', notifyListeners)
```

优点：不需要服务端配置（hash 不发送到服务器）。缺点：URL 带 `#`，不够优雅；锚点功能与路由冲突。这正是「极力不推荐」的原因，现代浏览器普遍支持 History API，没有理由再用 hash。

### Memory History

历史栈保存在内存里，不依赖浏览器的 URL 或 history 对象。

```javascript
function createMemoryHistory() {
  let stack = ['/']
  let index = 0
  const listeners = []
  return {
    get location() { return { pathname: stack[index] } },
    push(to) { stack = stack.slice(0, index + 1); stack.push(to); index++; listeners.forEach(l => l()) },
    back() { if (index > 0) { index--; listeners.forEach(l => l()) } },
    listen(l) { listeners.push(l) },
  }
}
```

应用场景：**非浏览器环境**（React Native 测试、SSR、单元测试）。这是 `react-router-native` 的基础。

### 模式对比

| 模式 | URL 形态 | 底层 API | 服务端配置 | 适用场景 |
|---|---|---|---|---|
| `Browser History` | `/user/123` | `pushState` / `popstate` | 需要 fallback | 现代 Web 应用 |
| `Hash History` | `#/user/123` | `hash` / `hashchange` | 不需要 | 静态托管、老旧环境（不推荐） |
| `Memory History` | 内存中 | 无（纯 JS 栈） | 不需要 | 测试 / SSR / Native |

## 手写 Router：从路由配置到 Hooks

手写 React Router 最核心的源码，要覆盖路由处理、历史记录、历史变更与 Hooks 封装。下面按这个顺序实现。

### 路由配置与 createBrowserRouter

React Router v6 用数据 API：`createBrowserRouter(routes)` 接收路由数组，返回 router 对象，交给 `RouterProvider` 渲染：

```typescript
const routes = [
  { path: '/', element: <Home /> },
  { path: '/user/:id', element: <User /> },
  { path: '/about', element: <About /> },
]
const router = createBrowserRouter(routes)
// <RouterProvider router={router} />
```

### 路由匹配：matchRoutes

给定 URL，找出匹配的路由并提取动态参数（`:id`）：

```javascript
function matchRoutes(routes, pathname) {
  for (const route of routes) {
    const pattern = route.path
    // 把 '/user/:id' 转成正则 /^\/user\/([^/]+)$/
    const keys = []
    const regexSource = pattern.replace(/:([^/]+)/g, (_, key) => {
      keys.push(key)
      return '([^/]+)'
    })
    const match = pathname.match(new RegExp(`^${regexSource}$`))
    if (match) {
      const params = {}
      keys.forEach((key, i) => { params[key] = decodeURIComponent(match[i + 1]) })
      return { route, params }
    }
  }
  return null
}
// matchRoutes(routes, '/user/123').params === { id: '123' }
```

### useLocation：订阅路径变化

`useLocation` 的本质是把 history 的变更监听接入 React 状态：

```javascript
import { useState, useEffect } from 'react'

function useLocation(history) {
  const [location, setLocation] = useState(history.location)
  useEffect(() => {
    return history.listen(() => setLocation(history.location))
  }, [history])
  return location
}
```

每次 history 变化（push/back），listener 触发 `setLocation`，React 重新渲染。

### useNavigate：封装 history.push

一个常见结论是：`"useNavigate Hook 通过 useLocation 获取当前路径，并通过 history.push 进行跳转"`。手写版：

```javascript
import { useContext } from 'react'

function useNavigate() {
  const history = useContext(HistoryContext)
  return (to, options = {}) => {
    if (options.replace) history.replace(to)
    else history.push(to)
  }
}
```

`useParams` 则从匹配的路由参数里取值：

```javascript
function useParams() {
  return useContext(ParamsContext) // { id: '123' }
}
```

### RouterProvider：把一切串起来

```jsx
function RouterProvider({ router, children }) {
  const location = useLocation(router.history)
  const matched = matchRoutes(router.routes, location.pathname)

  return (
    <HistoryContext.Provider value={router.history}>
      <ParamsContext.Provider value={matched?.params ?? {}}>
        {matched ? matched.route.element : <NotFound />}
      </ParamsContext.Provider>
    </HistoryContext.Provider>
  )
}
```

完整链路：**URL 变化 → history listener → useLocation 更新 → matchRoutes 重新匹配 → 渲染新组件**。

## 方案对比

### react-router-dom 与 react-router-native 的分层

一个常被问到的问题是 `"router dom 跟 router native 的联系，为什么会这样设计"`。React Router 采用核心库 + 宿主适配的分层：

- `react-router`：核心路由逻辑（匹配、Hooks、上下文），不依赖具体宿主。
- `react-router-dom`：浏览器适配（`BrowserRouter` / `Link` / `<a>` 集成）。
- `react-router-native`：React Native 适配（`Linking` / 触摸事件）。

这与 React 本身的 `react` + `react-dom` + `react-native` 分层思想一致，核心算法与宿主渲染解耦。

### TanStack Router 的类型安全

一个常见结论是 `"很多开发者诟病 React Router 类型不安全"`。与之对比，TanStack Router 的核心优势是**基于路由配置推导完整类型**：

| 维度 | React Router v6 | TanStack Router |
|---|---|---|
| 路由定义 | 对象数组（运行时） | 类型化路由树（编译期） |
| `params` 类型 | `Record<string, string \| undefined>` | 按路由精确推导 |
| 类型安全 | 弱（字符串路径） | 强（路径/参数自动补全） |
| 上手成本 | 低 | 中高 |

React Router 也在 v6.4+ 的数据 API 中增强了类型支持，但 TanStack Router 的类型推导更彻底。

## API 速览（API Overview）

### `createBrowserRouter`

- **所属库**：`react-router-dom`
- **签名**：`createBrowserRouter(routes: RouteObject[]): Router`
- **返回**：router 对象，传给 `RouterProvider`
- **参数**：`routes` 为路由配置数组（`path` / `element` / `children`）

```javascript
const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/user/:id', element: <User /> },
])
```

### `RouterProvider`

- **所属库**：`react-router-dom`
- **签名**：`<RouterProvider router={router} />`
- **说明**：数据路由模式的根组件

```jsx
root.render(<RouterProvider router={router} />)
```

### `useNavigate`

- **所属库**：`react-router-dom`
- **签名**：`useNavigate(): (to: string | number, options?: NavigateOptions) => void`
- **返回**：导航函数；数字参数表示历史栈相对位置（`-1` 后退）

```javascript
const navigate = useNavigate()
navigate('/user/123')       // 跳转
navigate(-1)                // 后退
```

### `useLocation`

- **所属库**：`react-router-dom`
- **签名**：`useLocation(): Location`
- **返回**：`{ pathname, search, hash, state, key }`

```javascript
const { pathname } = useLocation()
```

### `useParams`

- **所属库**：`react-router-dom`
- **签名**：`useParams(): Record<string, string | undefined>`
- **返回**：当前路由的动态参数

```javascript
const { id } = useParams() // '/user/123' → id === '123'
```

## Demo 简单示例（Complete Demo）

提供一个**可在浏览器直接运行**的手写 Router：实现 Memory History + 路由匹配 + useLocation/useNavigate/useParams，配一个可切换页面的 React 应用（用 CDN 加载 React，浏览器直接打开）。

### 运行说明

保存为 `router-demo.html`，浏览器直接打开。通过 CDN 加载 React 18 与 Babel Standalone（仅用于浏览器内编译 JSX），零构建配置。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8"><title>Minimal Router</title>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel">
    const { useState, useEffect, useContext, createContext } = React

    // ---------- Memory History ----------
    function createMemoryHistory() {
      let stack = ['/']
      let index = 0
      const listeners = []
      return {
        get location() { return { pathname: stack[index] } },
        push(to) {
          stack = stack.slice(0, index + 1)
          stack.push(to); index++
          listeners.forEach(l => l())
        },
        back() {
          if (index > 0) { index--; listeners.forEach(l => l()) }
        },
        listen(l) { listeners.push(l); return () => {} },
      }
    }

    // ---------- 路由匹配 ----------
    function matchRoutes(routes, pathname) {
      for (const route of routes) {
        const keys = []
        const source = route.path.replace(/:([^/]+)/g, (_, k) => { keys.push(k); return '([^/]+)' })
        const m = pathname.match(new RegExp('^' + source + '$'))
        if (m) {
          const params = {}
          keys.forEach((k, i) => params[k] = decodeURIComponent(m[i + 1]))
          return { route, params }
        }
      }
      return null
    }

    // ---------- Context ----------
    const HistoryContext = createContext(null)
    const ParamsContext = createContext({})

    function useLocation(history) {
      const [loc, setLoc] = useState(history.location)
      useEffect(() => history.listen(() => setLoc(history.location)), [history])
      return loc
    }
    function useNavigate() {
      const history = useContext(HistoryContext)
      return (to) => history.push(to)
    }
    function useParams() { return useContext(ParamsContext) }

    // ---------- RouterProvider ----------
    function RouterProvider({ router }) {
      const loc = useLocation(router.history)
      const matched = matchRoutes(router.routes, loc.pathname)
      return (
        <HistoryContext.Provider value={router.history}>
          <ParamsContext.Provider value={matched ? matched.params : {}}>
            <p>当前路径: {loc.pathname}</p>
            {matched ? matched.route.element : <div>404</div>}
          </ParamsContext.Provider>
        </HistoryContext.Provider>
      )
    }

    // ---------- 页面组件 ----------
    function Home() {
      const nav = useNavigate()
      return <div><h2>Home</h2><button onClick={() => nav('/user/123')}>去用户页</button></div>
    }
    function User() {
      const { id } = useParams()
      const nav = useNavigate()
      const history = useContext(HistoryContext)
      return <div><h2>User: {id}</h2>
        <button onClick={() => nav('/about')}>去 About</button>
        <button onClick={() => history.back()}>后退</button></div>
    }
    function About() {
      return <div><h2>About</h2></div>
    }

    // ---------- 组装 ----------
    const router = {
      history: createMemoryHistory(),
      routes: [
        { path: '/', element: <Home /> },
        { path: '/user/:id', element: <User /> },
        { path: '/about', element: <About /> },
      ],
    }

    ReactDOM.createRoot(document.getElementById('root')).render(
      <RouterProvider router={router} />
    )
  </script>
</body>
</html>
```

### 代码说明

- `createMemoryHistory` 用数组 + 索引模拟历史栈，`push` 截断未来记录，`back` 回退索引。
- `matchRoutes` 把 `:id` 转成捕获组，提取动态参数。
- `useLocation` 用 `useState` + `useEffect` 把 history 监听接入 React。
- `useNavigate` 从 Context 取 history，封装 `push`；`useParams` 从 Context 取匹配参数。
- `RouterProvider` 是核心：路径变化 → 重新匹配 → 渲染新组件。

### 技术点总结

- 三种历史模式的差异与 Memory History 的实现
- 路由匹配的动态参数提取（`:id` → 正则捕获组）
- Hooks 封装：`useLocation`（订阅）/ `useNavigate`（导航）/ `useParams`（参数）
- URL 作为状态源驱动 React 渲染的设计思想

## 项目难点与解决方案

### 核心难点

如何把浏览器 URL 的变化（外部状态）与 React 内部状态同步，同时支持动态路由参数与历史前进后退？

### 解决方案

- **History 抽象层**：把 `pushState`/`hash`/`内存栈` 统一成 `{ location, push, back, listen }` 接口，Router 核心不关心具体模式。
- **订阅桥接**：`useLocation` 用 `useEffect` 把 history 的 `listen` 转成 React state 更新。
- **路由匹配**：把路径模式编译成正则，提取参数存入 Context，供 `useParams` 消费。

### 广度

覆盖 React Router v6 的数据 API、三种 History 模式、`react-router-dom`/`native` 分层，以及 TanStack Router 的类型安全对比，延伸到 SSR 与测试场景（Memory History）。

### 深度

深入到手写实现：History 栈的截断逻辑（`slice(0, index + 1)`）、动态路由的正则编译、Hooks 与 Context 的桥接，每个环节对应真实 Router 源码的核心机制。

### 复杂度

- **时间复杂度**：`matchRoutes` O(路由数)；正则匹配单路由 O(路径长度)。
- **工程复杂度**：嵌套路由、路由守卫、懒加载、滚动恢复等是生产级 Router 的额外复杂度，本文最小实现聚焦核心链路。

## 面试考点精讲

### 题目一：Browser、Hash、Memory 三种 history 模式的核心差异是什么？什么场景下必须用 Memory

**【标准答案】**

> 三者都是把「当前位置」当状态源，差别只在状态存在哪：Browser 存在真实 URL 路径，Hash 存在 `#` 之后，Memory 存在内存数组里，所以只有 Memory 不依赖宿主。

① **Browser 模式**：导航调 `history.pushState(null, '', to)` 改地址栏且不刷新页面，回退靠 `popstate` 事件。代价是 URL 干净（`/user/123`）但路径真实存在，直接访问或刷新时服务器必须把未知路径 fallback 回 `index.html`，否则 404。
② **Hash 模式**：导航直接写 `window.location.hash = to`，监听 `hashchange`。hash 段不会发给服务器，所以纯静态托管零配置也能跑；代价是 URL 带 `#`，而且 `#` 原本的锚点跳转语义与路由争用同一个字段。
③ **Memory 模式**：`createMemoryHistory` 用 `stack` 数组加 `index` 指针模拟历史，`get location()` 返回 `{ pathname: stack[index] }`，`push` 与 `back` 只改数组和指针，全程不碰 `window`。
④ **取舍**：有浏览器宿主就选 Browser，因为 Hash 的免配置优势在现代托管加一条 fallback 规则面前不值一提，而 URL 形态是长期可见的产品成本；一旦没有 `window`，就只能 Memory，这不是偏好问题而是能力问题。

**【机制串联】**

用户点链接 → `navigate(to)` → Browser 走 `pushState`、Hash 改 `location.hash` → 前者手动调 `notifyListeners()`、后者由浏览器抛 `hashchange` → listener 收到后读新 location → Router 重新 `matchRoutes` → 渲染新组件。

**【场景延伸】**

- 单元测试里渲染路由组件，必须用 Memory History，因为 jsdom 的 `pushState` 不产生 `popstate`，用 Browser 模式测前进后退会全绿但什么都没验证到。
- SSR 首屏要按请求 URL 预匹配路由，服务端没有浏览器历史栈，只能用内存实例带上 `initialEntries` 喂给同一套 `matchRoutes`。
- React Native 没有 DOM 也没有 `window.history`，`react-router-native` 就是建立在内存栈思路上，把原生导航事件桥接成 `listen` 回调。

**【追问】**

- Hash 模式真的完全不需要服务端配置吗？答：路由层不需要，但 `#` 之前的部分仍会被请求，入口 HTML 必须能从服务器取到，只是深链接不会 404。
- `pushState` 之后浏览器会不会自动触发 `popstate`？答：不会，`pushState` 与 `replaceState` 一律静默，这正是示例里必须手动调 `notifyListeners()` 的原因，漏了这一句的表现是地址变了页面不动。

**【易错】** 说「Hash 兼容性更好所以更稳」。现代浏览器全线支持 History API，Hash 的真实代价是锚点冲突与 URL 语义污染，把这条答成兼容性优势是判断反了。

### 题目二：手写 Router 时，`useLocation` 是怎么把外部 URL 变化接进 React 的

**【标准答案】**

> 它把「history 变化」这个外部事件源，用 `useState` 存快照、`useEffect` 挂订阅，降级成一个普通 React 状态，之后的重渲染交给 React 自己调度。

① **状态起点**：`useState(history.location)` 用当前 location 做初值，首帧就拿到正确路径，不需要等一次事件才对齐，否则首屏必然闪一次错误路由。
② **订阅桥接**：`useEffect` 里执行 `history.listen(() => setLocation(history.location))`，并把 `listen` 的返回值原样 `return` 出去当清理函数，卸载时自动退订。
③ **依赖项**：依赖数组写 `[history]` 而不是空数组，history 实例换了就必须重新订阅，否则新实例上的变化永远进不来。
④ **取舍**：这是「拉模式」，listener 回调不接收参数，而是回头读 `history.location`，好处是 history 不必知道订阅者要什么，代价是同一轮里的多次变化会被合并成一次渲染，中间态丢失。

**【机制串联】**

`history.push(to)` → 内部更新 `stack` 与 `index` 后遍历 `listeners` → 回调执行 `setLocation(history.location)` → React 调度一次更新 → `RouterProvider` 重跑 → `matchRoutes` 用新 `pathname` 重匹配 → 命中路由的 `element` 替换旧元素。

**【场景延伸】**

- 两个组件各自调 `useLocation` 会得到两份 `useState` 和两条订阅，路径变化时各自 `setState`，React 18 的自动批处理把它们并成一次提交，不会出现撕裂渲染。
- 要做「路由变化上报 PV」，不能写在渲染函数体里，要单独 `useEffect` 依赖 `location.pathname`，否则每次重渲染都重复上报。
- 滚动恢复这类副作用要等元素真正挂载后再执行，所以得放在 `useEffect` 里按 `location.key` 触发，而不是在 `RouterProvider` 的渲染过程中读 DOM。

**【追问】**

- 为什么 `return` 掉 `listen` 的返回值就够了？答：`history.listen` 返回的解除函数本身就是清理函数，React 在依赖变化和卸载时各调一次，订阅数不会累积。
- 用户按浏览器后退，`useLocation` 拿得到吗？答：拿得到，前提是 Browser 模式下监听了 `popstate`；在 Browser 模式下，历史导航只会触发 `popstate`，Hash 模式对应的事件是 `hashchange`。

**【易错】** 答成「Router 轮询 URL 或监听 `hashchange` 判断变化」。真实模型是 history 层主动通知订阅者、Router 只是订阅者之一，轮询既不准又浪费帧。

### 题目三：动态路由 `/user/:id` 是怎么匹配的？React Router 和 TanStack Router 的类型安全差异在哪

**【标准答案】**

> 匹配是把 `:id` 这类参数段编译成捕获组 `([^/]+)`，用生成的正则整串匹配，再按 `keys` 的下标把捕获值还原成具名参数；类型安全的差异来自「路由是运行时对象还是类型化路由树」。

① **模式编译**：`pattern.replace(/:([^/]+)/g, ...)` 一边把每个参数段换成 `([^/]+)`，一边把参数名推进 `keys` 数组，两者靠下标隐式对齐，这是整段实现里最脆的一处。
② **整串匹配**：正则拼成 `^${regexSource}$` 再对 `pathname` 做 `match`，加了首尾锚点才不会让 `/user/123/extra` 误命中 `/user/:id`。
③ **参数还原**：`keys.forEach((key, i) => params[key] = decodeURIComponent(match[i + 1]))`，`+1` 是因为 `match[0]` 是整串；必须 `decodeURIComponent`，否则中文参数和带空格的值会一直是百分号编码。
④ **类型差异**：React Router 的 `useParams()` 返回 `Record<string, string | undefined>`，参数名和是否存在全靠人记；TanStack Router 把路由定义成类型化路由树，路径字面量与 params 在编译期推导，跳错路径或读错参数名直接报错，代价是路由声明要写成可推导的形式，上手成本明显更高。

**【机制串联】**

拿到 `location.pathname` → 遍历路由表逐条编译正则 → 首个命中即 `return { route, params }` → params 塞进 `ParamsContext` → `useParams()` 读 Context → 组件渲染；全表不命中返回 `null` → 渲染 `NotFound`。

**【场景延伸】**

- 同时有 `/user/:id` 和 `/user/new` 两条，静态段更具体的必须放前面，因为这里是「首个命中即返回」，顺序反了 `/user/new` 永远进不去。
- 参数值本身可能带 `/` 时 `([^/]+)` 会被截断，要换成允许斜杠的捕获组或改用通配段，不能指望 `decodeURIComponent` 补救。
- 需要可选参数 `/user/:id?` 时当前实现不支持，正则会把 `?` 当字面量，得先做可选段改写再编译。

**【追问】**

- 为什么不在每次渲染时重新编译正则？答：编译结果只跟 `route.path` 有关，可以在路由表构建时一次算好缓存，渲染路径只做 `match`，否则每次导航都在重复做字符串替换。
- 嵌套路由怎么匹配？答：父级匹配出前缀后把剩余路径交给 `children` 继续匹配，结果要拼成一条从根到叶的链，不能只返回最深的那个。
- TanStack 的类型安全靠什么实现？答：靠 `as const` 保住路径字面量类型，配合文件式路由在构建期生成路由树类型，运行时行为并不比 React Router 神奇。

**【易错】** 漏答 `decodeURIComponent`，或把 `keys` 与捕获组的关系说成「按名字匹配」。正则捕获组没有名字，全靠 `keys` 的数组下标对应，这是本题的机制点。

### 题目四：`RouterProvider` 为什么要拆 `HistoryContext` 和 `ParamsContext` 两个 Context，合成一个会怎样

**【标准答案】**

> 因为两者变化频率和消费方完全不同：history 实例整个生命周期不变，params 每次导航都变，合成一个会让只关心导航能力的组件跟着参数一起重渲染。

① **变化频率**：`HistoryContext` 的值是 `router.history`，创建一次就固定；`ParamsContext` 的值是 `matched ? matched.params : {}`，每次路径变化都是新对象，连 `{}` 兜底都是新引用。
② **消费方不同**：`useNavigate` 只取 history，它不关心当前参数；`useParams` 只读参数。放同一个 Context 里，任何用到 `useNavigate` 的组件都会被 params 引用变化牵连重渲染。
③ **兜底语义**：不命中路由时 `ParamsContext` 传 `{}`，`useParams` 解构出来是 `undefined` 而不是抛错，组件可以安全走空值分支，这是 `matched?.params ?? {}` 这一句的真正作用。
④ **取舍**：拆开要多一层 Provider 嵌套，也留下一处不一致，`useLocation` 是接收 `history` 参数而 `useNavigate` 从 Context 取；统一成「谁需要谁传入」更好测，统一成 Context 组件少一个参数，混合写法的代价是同一份依赖有两条获取路径。

**【机制串联】**

`RouterProvider` 渲染 → `useLocation(router.history)` 拿当前 location → `matchRoutes` 匹配 → 外层 `HistoryContext.Provider` 传 history → 内层 `ParamsContext.Provider` 传 params → 子组件按需 `useContext` → 路径变化触发 `setLocation` → 子树按新引用重新渲染。

**【场景延伸】**

- 只需要「导航能力」而不关心路由的纯按钮组件，从 `HistoryContext` 取值即可，它不会因为路径变化被牵动。
- 要做路由级权限，判断应放在 `matchRoutes` 之后、渲染 element 之前，读 `matched.route` 决定重定向；放在子组件的 `useEffect` 里会先渲染一帧再跳，出现内容泄露。
- 懒加载路由要把 `element` 换成 `lazy` 或 `Suspense` 包裹，`RouterProvider` 里那句 `matched ? element : <NotFound />` 得同时兜住加载中状态，否则会先闪 404。

**【追问】**

- 为什么 `ParamsContext` 默认值是 `{}` 而不是 `null`？答：让 `useParams()` 在 Provider 外调用也能解构不崩，把「没有参数」和「没接 Provider」区分成可降级而非抛错。
- Context 值每次都是新对象有什么代价？答：所有 `useContext` 消费者都会重渲染，所以要 `useMemo` 稳定引用，或者干脆像这里一样接受「导航必然导致重渲染」。
- 这个最小实现能直接上生产吗？答：不能，缺嵌套路由、懒加载、滚动恢复、`replace` 之外的 `navigate(-1)` 语义，它只覆盖核心链路。

**【易错】** 把拆分理由答成「代码更清晰」。真正的理由是引用稳定性与订阅粒度，讲不出「新对象导致消费者全量重渲染」这一层等于没答。

## 参考文档

| 技术点 | 说明 | 链接 |
|---|---|---|
| `React Router` | 官方主页 | [React Router 官网](https://reactrouter.com/) |
| `createBrowserRouter` | 数据路由入口 | [createBrowserRouter 文档](https://reactrouter.com/en/main/routers/create-browser-router) |
| `RouterProvider` | 数据路由根组件 | [RouterProvider 文档](https://reactrouter.com/en/main/routers/router-provider) |
| `useNavigate` | 导航 Hook | [useNavigate 文档](https://reactrouter.com/en/main/hooks/use-navigate) |
| `useLocation` | 位置 Hook | [useLocation 文档](https://reactrouter.com/en/main/hooks/use-location) |
| `useParams` | 参数 Hook | [useParams 文档](https://reactrouter.com/en/main/hooks/use-params) |
| `History API` | 浏览器 History | [MDN History API](https://developer.mozilla.org/zh-CN/docs/Web/API/History_API) |
| `TanStack Router` | 类型安全路由 | [TanStack Router 文档](https://tanstack.com/router/latest) |

## 总结

本文围绕 React Router 的原理与手写实现，系统梳理了前端路由的核心机制。技术栈要点总结如下：

- **路由三职责**：URL→视图映射、历史记录管理、变更监听；本质是把 URL 当作状态源接入 React。
- **三种历史模式**：`Browser History`（`pushState`/`popstate`，需服务端 fallback）、`Hash History`（`hashchange`，不推荐）、`Memory History`（内存栈，用于测试/SSR/Native）。
- **数据路由 API**：`createBrowserRouter(routes)` + `RouterProvider`，路由配置对象化。
- **路由匹配**：把 `:id` 模式编译成正则，提取动态参数存入 Context。
- **Hooks 封装**：`useLocation`（history 监听→React state）、`useNavigate`（封装 push）、`useParams`（读 Context 参数）。
- **分层设计**：`react-router`（核心）+ `react-router-dom`/`native`（宿主适配），与 React 的分层思想一致。
- **方案对比**：React Router v6 上手简单但类型较弱，TanStack Router 基于路由树推导精确类型。
- **完整链路**：URL 变化 → history listener → useLocation 更新 → matchRoutes 重匹配 → 渲染新组件。

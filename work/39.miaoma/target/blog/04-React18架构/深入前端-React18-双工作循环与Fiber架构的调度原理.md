# 深入前端: React18-双工作循环与 Fiber 架构的调度原理

> 本文结合 React 18 源码，剖析 React 运行时的整体架构：从 JSX 到 Fiber 的创建链路、Scheduler 与 Reconciler 两大工作循环的分工、从 expirationTime 到 Lane 模型的演进、以及栈调和被 Fiber 替代的根本原因。所有技术判断均可对照 React 18 源码验证。

## 纲要

- 运行时核心包分工
  - `react` / `react-dom` / `react-reconciler` / `scheduler` 四层职责
  - 宿主适配层与算法层的边界
- 从 JSX 到 Fiber 的完整链路
  - `JSX` → `React.createElement` → `ReactElement` → `Fiber` → `commitRoot`
  - `createRoot` 与 `createRootImpl` 的初始化时序
- 双工作循环
  - `Scheduler` 优先级调度循环（`workLoop`）
  - `react-reconciler` 更新循环（`workLoopConcurrent`）
  - 时间切片与 `shouldYieldToHost`
- 调度模型的演进
  - 栈调和（`Stack Reconciler`）的不可中断问题
  - `Fiber` 链表结构与可中断渲染
  - `expirationTime` → `Lane` 位模型
- 可运行示例
  - 最小 Fiber 工作循环模拟
  - `useTransition` 优先级验证
- API 速览 / Demo / 难点 / 参考文档

## 运行时核心包的分层

React 18 的运行时由四个核心包构成，职责边界清晰。这四个包不是需要死记的清单，而是理解源码目录结构的地图。

| 包 | 职责 | 是否感知宿主环境 |
|---|---|---|
| `react` | 暴露 `createElement` / `useState` 等公共 API | 否 |
| `react-dom` | 宿主渲染层，把 Fiber 树提交到真实 `DOM` | 是（浏览器） |
| `react-reconciler` | 调和算法层，负责 `diff`、Fiber 构建、提交 | 否（通过 `HostConfig` 注入宿主能力） |
| `scheduler` | 任务优先级调度、时间切片 | 否 |

这个分层的关键在于：**`react-reconciler` 与 `scheduler` 是纯算法层**。它们不知道自己运行在浏览器、`React Native` 还是 `@react-three/fiber` 的三维场景里。React Native、React Three Fiber 这类渲染器正是这个设计决策的体现：同一套调和与调度算法，通过不同的 `HostConfig` 适配到不同渲染目标。

```dir
packages/
├── react/                      # 公共 API：createElement / hooks
├── react-dom/                  # 浏览器宿主：createRoot / 事件系统
├── react-reconciler/           # 调和算法
│   └── src/
│       ├── ReactFiberWorkLoop.new.js   # 更新循环 workLoopConcurrent
│       ├── ReactFiberBeginWork.new.js  # 递阶段
│       └── ReactFiberCompleteWork.new.js
├── scheduler/                  # 优先级调度
│   └── src/
│       └── Scheduler.js        # workLoop / shouldYieldToHost
└── react-native-renderer/      # 另一宿主（同一 reconciler）
```

> 读源码时优先看 `new` 文件而非 `old` 文件（`ReactFiberWorkLoop.new.js`），因为 `old` 是迭代中待移除的旧实现。这是 React 18 源码里的真实命名约定（`.new.js` 后缀确实存在）。

## 从 JSX 到 Fiber 的创建链路

从 JSX 经 JSX Runtime 转成 `React.createElement` 调用、创建 `ReactElement`、再调和为 `Fiber`，把这条链路展开成精确的调用链：

```mermaid
flowchart LR
    A[JSX 语法] -->|Babel 编译| B[React.createElement 调用]
    B -->|执行| C[ReactElement 对象树]
    C -->|createRoot.render| D[react-reconciler 调和]
    D -->|beginWork| E[Fiber 节点树 workInProgress]
    E -->|completeWork| F[完成态 Fiber]
    F -->|commitRoot| G[react-dom 提交到 DOM]
    G --> H[真实 UI]
```

**关键点：`ReactElement` 与 `Fiber` 是两种不同结构。**

- `ReactElement` 是**不可变的描述对象**（`type` / `props` / `key`），每次渲染重新创建。
- `Fiber` 是**可复用的工作单元**（`child` / `sibling` / `return` 指针 + `alternate` 双缓冲），承载调度状态。

从 `ReactElement` 到创建 `Fiber`、进入更新队列，最后到 `commitRoot` 提交，这正是 `ReactElement` 被调和为 `Fiber`、最终提交的过程。

```typescript
// ReactElement 的结构（react 包）
interface ReactElement {
  $$typeof: symbol        // REACT_ELEMENT_TYPE
  type: string | Function // 标签名或组件函数
  key: string | null
  props: Record<string, unknown>
}

// Fiber 的核心结构（react-reconciler 包，精简）
interface Fiber {
  tag: number             // 节点类型：FunctionComponent / HostComponent ...
  type: any
  stateNode: any          // 指向真实 DOM 或组件实例
  return: Fiber | null    // 父节点
  child: Fiber | null     // 第一个子节点
  sibling: Fiber | null   // 下一个兄弟节点
  alternate: Fiber | null // 双缓冲：指向另一棵树上的对应节点
  lanes: number           // 调度优先级（React 18，Lanes 位掩码）
  flags: number           // 副作用标记：Placement / Update / Deletion
}
```

`child` / `sibling` / `return` 把树转成**链表结构**，这是 Fiber 可中断遍历的基础，遍历可以用指针状态保存进度，随时暂停、恢复。

## 双工作循环：Scheduler 与 Reconciler

React 运行时有「两大工作循环」：一个是优先级调度循环，一个是更新循环。这是理解 React 并发的钥匙。

### Scheduler 的 workLoop

`Scheduler` 维护一个按优先级排序的任务队列，每次取出最高优先级任务执行，并在时间片耗尽时让出主线程：

```javascript
// scheduler/src/Scheduler.js（简化自真实源码）
function workLoop(hasTimeRemaining, initialTime) {
  let currentTime = initialTime
  currentTask = peek(taskQueue) // 按优先级取出第一个任务

  while (currentTask !== null) {
    // 核心：时间片检查
    if (currentTask.expirationTime > currentTime && (!hasTimeRemaining || shouldYieldToHost())) {
      break // 让出主线程，等待下一次调度
    }

    const callback = currentTask.callback
    if (typeof callback === 'function') {
      const continuation = callback(didUserCallbackTimeout)
      if (continuation !== null) {
        currentTask.callback = continuation // 任务未完成，保留续集
      } else {
        pop(taskQueue) // 任务完成，出队
      }
    }
    currentTask = peek(taskQueue)
  }
}
```

`shouldYieldToHost()` 是时间切片的守门员，浏览器环境下通常检查 `performance.now()` 是否超过 5ms 的帧预算。这一机制常被概括成「expirationTime 时间切片机制」，源码里对应的是 `expirationTime` 与 `shouldYieldToHost` 的配合。

### Reconciler 的 workLoopConcurrent

`react-reconciler` 的循环负责构建 Fiber 树，它会在每个工作单元后检查是否需要让出：

```javascript
// react-reconciler/src/ReactFiberWorkLoop.new.js（简化）
function workLoopConcurrent() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress) // 处理一个 Fiber 单元
  }
}

function performUnitOfWork(fiber) {
  const next = beginWork(fiber)   // 递：创建子 Fiber
  fiber.memoizedProps = fiber.pendingProps

  if (next === null) {
    completeUnitOfWork(fiber)     // 归：向上回溯
  } else {
    workInProgress = next
  }
}
```

两个循环通过 `shouldYield` 呼应：**Scheduler 决定「该不该让出」，Reconciler 在让出点暂停遍历**。这就是「可中断渲染」的实现，更新中断后，已构建的 Fiber 状态保存在 `workInProgress` 指针里，下次恢复从断点继续。

```mermaid
sequenceDiagram
    participant S as Scheduler
    participant R as Reconciler
    participant H as Host(DOM)

    S->>R: 调度更新任务(callback)
    loop 每个时间片
        R->>R: workLoopConcurrent 处理 Fiber 单元
        R->>S: shouldYield()?
        alt 时间片耗尽
            S-->>R: yield，保存 workInProgress
            S->>S: 下一帧重新调度
        end
    end
    R->>H: commitRoot 一次性提交
```

注意 **`commitRoot` 是不可中断的**，渲染阶段（render phase）可中断，提交阶段（commit phase）必须一次性完成，否则会出现 UI 不一致。这是 React 并发模型的核心约束。

## 从栈调和到 Fiber：为什么要重构

React 16 之前用的是栈调和（Stack Reconciler），后来重构为 Fiber。这不是简单的实现替换，而是解决了栈调和的根本缺陷。

**栈调和的问题**：递归遍历组件树，调用栈一旦开始就无法中断。深度较大的树会让主线程长时间被占用，导致输入卡顿、动画掉帧。

```javascript
// 栈调和：递归不可中断
function reconcile(element) {
  render(element)                                // 渲染当前节点
  element.props.children.forEach(reconcile)      // 递归子节点，无法暂停
}
```

**Fiber 的解法**：把递归改写成**可中断的链表遍历**。每个 Fiber 是一个工作单元，`child` / `sibling` / `return` 指针完整记录了遍历位置，中断后可从任意节点恢复。

| 维度 | 栈调和（Stack Reconciler） | Fiber |
|---|---|---|
| 遍历方式 | 递归调用栈 | 链表指针迭代 |
| 可中断性 | 否（栈帧无法保存进度） | 是（指针保存进度） |
| 优先级 | 无，先进先出 | 支持（`Lanes` 分级） |
| 主线程占用 | 一次性到底 | 时间切片，分段让出 |
| 数据结构 | 元素树 | 双缓冲 Fiber 树 |

## 从 expirationTime 到 Lane 模型

调度模型从 expirationTime 时间切片机制演进到 Lane 模型，这是 React 调度演进的真实主线。

**早期 expirationTime 模型**：每个更新计算一个绝对过期时间戳，值越小优先级越高。问题在于，它只能表达「单一优先级」，难以处理「批中包含多个不同优先级更新」的场景。

**React 18 的 Lane 模型**：用 32 位整数的**位掩码**表示优先级（源码里 `TotalLanes = 31`，即实际使用 31 条赛道），每一位（或几位）是一条「赛道」（lane）：

```typescript
// react-reconciler/src/ReactFiberLane.new.js（节选，省略 Hydration 等专用 lane）
export const TotalLanes = 31
export const NoLane              = 0b0000000000000000000000000000000
export const SyncLane            = 0b0000000000000000000000000000001
export const InputContinuousLane = 0b0000000000000000000000000000100
export const DefaultLane         = 0b0000000000000000000000000010000
const TransitionLane1            = 0b0000000000000000000000001000000
// 源码里过渡赛道是 TransitionLane1..16，文中统一简称 TransitionLane

// 位运算判断优先级
function includesSomeLane(a: number, b: number): boolean {
  return (a & b) !== 0
}
```

Lane 模型的优势：

1. **批量合并**：一个 fiber 的 `lanes` 字段可以同时携带多条赛道，一次渲染处理多个优先级。
2. **位运算高效**：优先级比较、合并、剔除都是位运算，O(1)。
3. **饥饿治理**：`root` 记录 `expiredLanes`，低优先级等待过久会被提升，避免永远得不到执行。

## API 速览（API Overview）

本篇章涉及的核心 API 与源码入口，逐一说明签名、参数、返回值与可运行示例。

### `React.createElement`

- **所属库**：`react`
- **签名**：`createElement(type, props, ...children): ReactElement`
- **参数**：`type` 为标签字符串或组件函数；`props` 为属性对象；`children` 为子节点变参
- **返回**：不可变的 `ReactElement` 描述对象

```javascript
import React from 'react'
const el = React.createElement('div', { className: 'box' }, 'hello')
console.log(el.type)         // 'div'
console.log(el.props)        // { className: 'box', children: 'hello' }
```

### `ReactDOM.createRoot`

- **所属库**：`react-dom/client`（React 18）
- **签名**：`createRoot(container: Element): Root`
- **返回**：含 `render(element)` 与 `unmount()` 的 Root 对象
- **说明**：React 18 并发渲染的入口，替代旧版 `ReactDOM.render`

```jsx
import { createRoot } from 'react-dom/client'
import App from './App'
const root = createRoot(document.getElementById('root'))
root.render(<App />)
```

### `shouldYieldToHost`

- **所属库**：`scheduler`（内部 API）
- **签名**：`shouldYieldToHost(): boolean`
- **返回**：时间片耗尽返回 `true`，调度器让出主线程
- **说明**：浏览器实现读取当前时间，判断是否超过帧预算（默认 5ms）

```javascript
// 伪代码：浏览器实现
function shouldYieldToHost() {
  const timeElapsed = getCurrentTime() - startTime
  return timeElapsed >= frameInterval // frameInterval 通常 5ms
}
```

### `useTransition`

- **所属库**：`react`
- **签名**：`const [isPending, startTransition] = useTransition()`
- **返回**：`isPending` 标记过渡是否进行中；`startTransition(fn)` 把 `fn` 内的更新标记为 `TransitionLane` 低优先级
- **说明**：这是 Lane 模型在开发者 API 上的直接体现

```jsx
import { useState, useTransition } from 'react'

// 最小占位实现：换成真实的加载指示器与耗时计算即可
function Spinner() { return <span>loading…</span> }
function computeHugeResults(query) { return [] }

function Search() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [isPending, startTransition] = useTransition()

  function onChange(e) {
    setQuery(e.target.value)                         // 同步高优先级：输入框立即响应
    startTransition(() => {
      setResults(computeHugeResults(e.target.value))  // 低优先级：可被打断
    })
  }
  return <><input value={query} onChange={onChange} />{isPending && <Spinner />}</>
}
```

## Demo 简单示例（Complete Demo）

提供一个**完整可运行**的最小 Fiber 工作循环模拟，直观展示「可中断遍历」如何工作。它复刻了 `performUnitOfWork` 的递/归逻辑与 `shouldYield` 让出机制。

### 运行说明

将下面代码保存为 `fiber-loop.html`，用任意现代浏览器直接打开，按 F12 查看 Console 输出。零依赖，纯 JavaScript。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8"><title>Minimal Fiber Work Loop</title></head>
<body>
  <h2>最小 Fiber 工作循环（打开控制台看输出）</h2>
  <script>
    // 构造一棵"元素树"——模拟 ReactElement 结构
    const el = (type, children = [], text = '') => ({ type, children, text })

    const tree = el('App', [
      el('Header', [el('h1', [], 'Title')]),
      el('Main', [
        el('p', [], 'Hello'),
        el('p', [], 'Fiber'),
      ]),
      el('Footer', [el('span', [], 'End')]),
    ], 'App-root')

    // 把元素树转成 Fiber 链表结构（child / sibling / return）
    let workInProgress = null
    function createFiber(element, returnFiber) {
      return {
        element,
        return: returnFiber,
        child: null,
        sibling: null,
        stateNode: null,
      }
    }
    function buildFibers(element, parent) {
      const fiber = createFiber(element, parent)
      const children = element.children || []
      children.forEach((child, i) => {
        const childFiber = buildFibers(child, fiber)
        if (i === 0) fiber.child = childFiber
        else {
          let sib = fiber.child
          while (sib.sibling) sib = sib.sibling
          sib.sibling = childFiber
        }
      })
      return fiber
    }

    const rootFiber = buildFibers(tree, null)
    workInProgress = rootFiber

    // 模拟 shouldYield：距上次让出后又处理了 N 个单元就“让出”一次
    let unitsProcessed = 0
    let lastYieldAt = 0
    const YIELD_EVERY = 3
    function shouldYield() {
      return unitsProcessed - lastYieldAt >= YIELD_EVERY
    }

    // 递阶段：返回第一个子节点
    function beginWork(fiber) {
      console.log('[beginWork]', fiber.element.type)
      return fiber.child
    }

    // 归阶段：向上回溯，找 sibling
    function completeUnitOfWork(fiber) {
      console.log('[completeWork]', fiber.element.type)
      let current = fiber
      while (current) {
        if (current.sibling) return current.sibling
        current = current.return
      }
      return null
    }

    function performUnitOfWork(fiber) {
      const next = beginWork(fiber)
      if (next === null) return completeUnitOfWork(fiber)
      return next
    }

    // 核心循环：模拟可中断渲染
    function workLoopConcurrent() {
      console.log('=== 渲染阶段（可中断）===')
      while (workInProgress !== null && !shouldYield()) {
        workInProgress = performUnitOfWork(workInProgress)
        unitsProcessed++
      }
      if (workInProgress !== null) {
        lastYieldAt = unitsProcessed
        console.log('--- 让出主线程（已处理 ' + unitsProcessed + ' 单元），下次从断点继续 ---')
        console.log('>>> 渲染未完成，保存 workInProgress 指针，等待下一帧')
        // 真实 React 由 Scheduler 重新调度；这里用 setTimeout 模拟下一帧
        setTimeout(workLoopConcurrent, 100)
      } else {
        console.log('=== commitRoot：一次性提交（不可中断）===')
      }
    }

    workLoopConcurrent()
  </script>
</body>
</html>
```

### 代码说明

- `buildFibers` 把元素树转成 `child`/`sibling`/`return` 链表，这是 Fiber 的核心结构。
- `workLoopConcurrent` 复刻 React 源码：`while (workInProgress && !shouldYield())`。
- `shouldYield` 按「距上次让出后又处理了 3 个单元」判定，模拟时间切片。让出时 `lastYieldAt` 记下已处理数、`workInProgress` 指针保留断点，下一帧从断点继续。
- 全部节点处理完后打印 `commitRoot`，对应真实 React 的不可中断提交阶段。

### 技术点总结

- Fiber 链表结构（`child`/`sibling`/`return`）支持可中断遍历
- 双工作循环：`beginWork`（递）+ `completeUnitOfWork`（归）
- 时间切片：`shouldYield` 让出 + 指针保存断点
- 渲染可中断 vs 提交不可中断的分界

## 项目难点与解决方案

### 核心难点

如何在大量更新并发时，既不阻塞主线程（保证输入响应），又能正确合并与提交所有更新？

### 解决方案

双工作循环 + Lane 优先级 + 双缓冲 Fiber 树的组合：

- **Scheduler** 用时间切片把长任务拆成短片段，每片结束检查 `shouldYieldToHost`。
- **Lane 模型** 给更新分级，紧急更新（用户输入）优先处理，过渡更新（`useTransition`）可被中断。
- **双缓冲**（`current` 与 `workInProgress` 两棵树通过 `alternate` 互指）：渲染在新树上进行，失败不影响当前 UI；成功后一次性切换。

### 广度

涉及 `react`、`react-dom`、`react-reconciler`、`scheduler` 四个包，横跨编译（JSX）、运行时（调和）、宿主（DOM 提交）三层，并延伸到 `React Native`、`@react-three/fiber` 等多端渲染器。

### 深度

深入到源码级机制：链表遍历的指针状态机、`shouldYieldToHost` 的 5ms 帧预算、Lane 的位运算合并、双缓冲的 `alternate` 指针切换，每一处都有明确的源码对应。

### 复杂度

- **时间复杂度**：单节点 `beginWork` O(1)，整棵树 O(n)；双缓冲使内存占用翻倍（两棵树）。
- **工程复杂度**：高并发下的饥饿治理（`expiredLanes` 提升）、中断恢复的指针一致性、提交阶段的原子性，都是 React 团队长期打磨的难点。

## 面试考点精讲

### 题目一：ReactElement 和 Fiber 有什么区别？为什么不直接用 ReactElement 做调和

**【标准答案】**

> Element 是不可变的描述对象，每次渲染重建；Fiber 是可复用的工作单元，带遍历指针与调度状态，调和只能用后者。

① **结构差异**：Element 只有 `type`、`key`、`props` 这几样描述信息；Fiber 带 `child`、`sibling`、`return` 三个指针，还有 `alternate` 双缓冲、`lanes` 优先级、`flags` 副作用标记。

② **为什么 Element 不够**：拿 Element 树做递归遍历，遍历位置只能存在调用栈里，栈帧没法持久化，一旦让出主线程进度就丢了。

③ **Fiber 的解法**：把树改写成链表，遍历位置变成可读写的指针状态，随时能暂停和恢复；顺带把优先级与副作用挂到节点上，一次遍历干三件事。

④ **取舍**：为此付出的是内存翻倍，因为要维护 `current` 与 `workInProgress` 两棵树。换成单树原地修改能省一半内存，但中断后无法回滚半成品，用户会看到中间态，这个代价不能接受。

**【机制串联】**

JSX 经编译变成 `createElement` 调用 → 得到 ReactElement 树 → `workLoopConcurrent` 里 `beginWork` 逐个生成 Fiber → `completeWork` 向上收口 → `commitRoot` 交给 `react-dom` 写真实 DOM。

**【场景延伸】**

- 如果只是一次性首屏渲染，没有并发更新。答：中断拿不到任何收益，这也是同步渲染路径仍然保留的原因。
- 如果组件数量极少但更新极频繁。答：瓶颈在调度与 diff 的固定开销，不在遍历深度，双树结构的意义被摊薄。

**【追问】**

- Fiber 就是一种 diff 算法吗？答：不是，它是数据结构加可中断的遍历状态机，diff 是在 `beginWork` 里对新旧 Fiber 做比较的那一步。
- `stateNode` 是干什么的？答：指向真实 DOM 或组件实例，提交阶段靠它把变更落到宿主上。

**【易错】** 把 Fiber 说成 diff 算法。它本质是数据结构，diff 只是跑在这个结构上的一步，混为一谈说明只读过二手文章。

### 题目二：React 的渲染阶段可以中断，提交阶段为什么必须一次性完成

**【标准答案】**

> 渲染阶段只在内存里建树，中断没有可见后果；提交阶段直接改真实 DOM，中断就会把半成品界面暴露给用户。

① **阶段分工**：渲染阶段跑 `beginWork` 与 `completeWork`，全程操作 `workInProgress` 这棵还没上屏的树；提交阶段由 `commitRoot` 一次性把变更刷到宿主。

② **中断点在哪**：`Scheduler` 的 `workLoop` 在时间片耗尽时 `break`，`react-reconciler` 的 `workLoopConcurrent` 在 `shouldYield()` 处停下，断点就是 `workInProgress` 指针。

③ **为什么 commit 不能断**：DOM 是逐节点写的，中途让出就等于用户先看到一个改了一半的界面，再等下一帧补齐。所以这一阶段要么整段做完，要么根本不开始。

④ **边界**：能放心中断的前提是双缓冲，`current` 树在渲染期间完全不动，渲染失败就整棵丢弃。代价是内存翻倍，这是并发渲染的入场费。

**【机制串联】**

触发更新 → `Scheduler` 排任务 → `workLoopConcurrent` 逐单元 `beginWork` → 时间片到、`shouldYield` 返回真则暂停并存指针 → 下一帧从断点续跑 → 全树完成 → `commitRoot` 一次提交。

**【场景延伸】**

- 如果在 commit 阶段触发了 `setState`。答：会排进下一轮更新，commit 自身不会重入，否则原子性就破了。
- 如果渲染阶段抛错。答：整棵 `workInProgress` 丢弃，`current` 不动，用户看到的还是旧界面。

**【追问】**

- 中断后凭什么能从断点继续？答：`workInProgress` 指针本身记录了下一个待处理单元，`performUnitOfWork` 直接拿它接着跑。
- `shouldYield` 和 `shouldYieldToHost` 是一回事吗？答：分处两层，前者是调和层的判断入口，后者是调度层读时钟的实现，浏览器下按 5ms 帧预算判。

**【易错】** 以为渲染阶段已经改了 DOM。渲染阶段只动内存里的 Fiber 树，DOM 一次都没碰，这个前提错了后面全错。

### 题目三：从 expirationTime 演进到 Lane 模型解决了什么问题？Lane 为什么用位掩码

**【标准答案】**

> 因为绝对过期时间只能表达一条优先级时间线，位掩码能让一个 fiber 的 `lanes` 同时携带多条赛道。

① **旧模型的缺陷**：每个更新算出一个绝对过期时间戳，值小者优先。它能排出先后，但没法表达「同一批更新里同时存在几种不同优先级」。

② **新模型的做法**：32 位整数当掩码，`SyncLane`、`InputContinuousLane`、`DefaultLane`、`TransitionLane` 各占一位，`lanes` 字段一次带上所有待处理的赛道。

③ **判断成本**：`includesSomeLane` 用 `(a & b) !== 0` 一次判完是否包含任意一条，合并与剔除全是位运算，常数时间。

④ **边界**：位掩码能表达组合，但不会自动排序，所以还要 `root` 记 `expiredLanes`，低优先级等太久被提升，否则会饿死。这条补偿逻辑是位模型的必要配套，不是可选优化。

**【机制串联】**

`setState` 生成 lane → 挂到 `fiber.lanes` 与 `root.pendingLanes` → `Scheduler` 取当前最高优先级的 lane 开跑 → 渲染完成清掉对应位 → 剩余低位留在 pending 里等下一轮。

**【场景延伸】**

- 如果更新用 `useTransition` 包裹。答：打上 `TransitionLane`，输入类更新先渲染，过渡更新被打断后整段重来。
- 如果低优先级持续被打断。答：`expiredLanes` 会把它提升为过期任务，保证最终一定执行。

**【追问】**

- 为什么不用递增序号表示优先级？答：序号只能逐条比较，判断「是否包含任意一条高优先级」要遍历，位运算一次就够。
- 两次更新什么时候能合并到同一批？答：lane 有交集就能在同一轮里一起处理，没有交集只能分轮。

**【易错】** 以为 `useTransition` 是延后执行。它是给更新打低优先级标记，可被打断重来，不是排队等一会儿再跑。

### 题目四：`react-reconciler` 和 `scheduler` 为什么要设计成不感知宿主

**【标准答案】**

> 因为它们只负责算法，宿主能力通过 `HostConfig` 注入，同一套调和与调度才能同时服务 DOM、Native 与三维渲染器。

① **四层分工**：`react` 出公共 API，`react-dom` 是浏览器宿主实现，`react-reconciler` 管 diff 与 Fiber 构建，`scheduler` 管优先级与时间切片。

② **边界在哪**：`react-reconciler` 不知道 DOM 存在，它只调 `HostConfig` 提供的接口，所以换渲染目标不用改一行算法。

③ **收益**：一份调和逻辑服务多个渲染器，React Native 与 `@react-three/fiber` 能共用同一套 reconciler 就是这条设计的直接结果。

④ **取舍**：抽象层让每次宿主操作多一层间接调用，有确定性的性能开销；换来跨端复用。代价是宿主实现必须严格守接口契约，漏一个方法整条链路就崩，而且出错位置离现场很远。

**【机制串联】**

应用调 `createRoot` → `react-dom` 提供 `HostConfig` → `react-reconciler` 用算法建 Fiber 树 → `scheduler` 按时间片驱动 → 提交阶段回调 `HostConfig` 操作真实宿主。

**【场景延伸】**

- 如果要写一个 canvas 渲染器。答：实现一套 `HostConfig` 就够了，算法层完全不用碰。
- 如果只想优化 DOM 侧性能。答：算法层改不动，只能从组件结构、`memo` 与订阅粒度下手。

**【追问】**

- 为什么 `scheduler` 要单独成包？答：调度与调和是两件正交的事，调度能力可以脱离 React 单独使用。
- 读源码该看 `new` 还是 `old` 文件？答：看 `new`，`old` 是迭代中待移除的实现，读了会得出过时结论。

**【易错】** 以为 diff 逻辑写在 `react-dom` 里。它属于 `react-reconciler`，`react-dom` 只提供宿主操作，这个归属一错，整套分层就讲不通。

## 参考文档

核心 API 与概念的官方文档 / 源码链接：

| 技术点 | 说明 | 链接 |
|---|---|---|
| `react` | 公共 API 包 | [React 官方文档](https://react.dev/reference/react) |
| `react-dom` | 宿主渲染层 | [react-dom 文档](https://react.dev/reference/react-dom) |
| `react-reconciler` | 调和算法（无官方文档，读源码） | [React 源码仓库](https://github.com/facebook/react/tree/main/packages/react-reconciler) |
| `scheduler` | 优先级调度（无官方文档，读源码） | [Scheduler 源码](https://github.com/facebook/react/tree/main/packages/scheduler) |
| `createRoot` | 并发渲染入口 | [createRoot API](https://react.dev/reference/react-dom/client/createRoot) |
| `useTransition` | 过渡优先级 API | [useTransition API](https://react.dev/reference/react/useTransition) |
| `Fiber` 架构 | 官方设计说明 | [React Fiber Architecture（社区经典）](https://github.com/acdlite/react-fiber-architecture) |
| `Lane` 模型 | 源码中的 Lane 定义 | [ReactFiberLane 源码](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberLane.js) |

> 说明：`react-reconciler` 与 `scheduler` 是内部包，React 官方不提供稳定 API 文档，正文中的源码片段对应 React 18 分支实现，链接指向官方仓库供核对。

## 总结

本文围绕 React 18 的调度原理，系统梳理了从 JSX 到 DOM 的完整链路与并发渲染的底层机制。技术栈要点总结如下：

- **四层包结构**：`react`（API）→ `react-reconciler`（调和）→ `scheduler`（调度）→ `react-dom`（宿主），算法层与宿主层解耦，一套 reconciler 支撑多端渲染。
- **Fiber 结构**：`child`/`sibling`/`return` 把树转成链表，`alternate` 实现双缓冲，是可中断渲染的数据结构基础。
- **双工作循环**：`Scheduler.workLoop` 负责优先级与时间切片（`shouldYieldToHost`），`workLoopConcurrent` 负责 Fiber 树构建，两者通过 `shouldYield` 呼应。
- **渲染与提交的分界**：render 阶段可中断（指针保存断点），commit 阶段（`commitRoot`）不可中断（保证 UI 原子性）。
- **调度演进**：`expirationTime`（绝对时间戳，单一优先级）→ `Lane`（32 位位掩码，支持批量合并与位运算），`useTransition` 是 Lane 在开发者 API 上的体现。
- **调和演进**：`Stack Reconciler`（递归不可中断，主线程阻塞）→ `Fiber`（链表可中断，时间切片）。
- **关键取舍**：双缓冲以内存翻倍换取渲染失败时当前 UI 不受影响；时间切片以调度开销换取输入响应性。

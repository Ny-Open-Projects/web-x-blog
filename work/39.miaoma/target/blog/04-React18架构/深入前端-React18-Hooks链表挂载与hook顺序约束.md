# 深入前端: React18-Hooks 链表挂载与 hook 顺序约束

> 函数组件没有实例，每次渲染都是重新执行一遍函数，那 `useState` 的值存在哪里，为什么第二次渲染还能拿到？答案是一条挂在 Fiber 上的单向链表。理解这条链表怎么建、怎么按位置取值，就能解释那条最迷惑人的规则：Hook 不能写在条件里。

## 纲要

- 状态存在哪：从实例到链表
  - 类组件的 `this.state` 与函数组件的空位
  - `fiber.memoizedState` 指向第一个 hook
- 一个 hook 对象的形状
  - `memoizedState` 与 `baseState`
  - `baseQueue` 与 `queue`
  - `next` 与链表的生长方向
- 挂载：`mountWorkInProgressHook`
  - `HooksDispatcherOnMount` 的分发表
  - `mountState` 与 `mountReducer` 的唯一差别
  - `basicStateReducer` 这层语法糖
- 更新：`updateWorkInProgressHook`
  - `currentHook` 与 `workInProgressHook` 两个游标
  - 从 current 复制还是复用
  - 为什么更新阶段要读旧链表
- 队列：环形链表与优先级跳过
  - `pending` 指向最后一个 update
  - `baseQueue` 与被跳过 update 的克隆
  - `dispatchSetState` 的 eagerState 短路
- 顺序约束的真正原因
  - 不是「记住顺序」而是「按位置取」
  - 条件调用为什么会让后一个 Hook 读到前一个的值
  - 静态检测能覆盖什么、不能覆盖什么
- 项目难点与解决方案
- 面试考点精讲
- API 速览 / Demo 简单示例 / 参考文档 / 总结

## 状态存在哪：从实例到链表

类组件的状态放在实例上。`new Component()` 得到一个对象，`this.state` 挂在这个对象上，实例的生命周期与 Fiber 的 `stateNode` 绑定，所以组件重新渲染时 `render()` 只是被再次调用，`this.state` 还在。

函数组件没有实例。每次渲染都是调用一次函数，函数体内的局部变量在调用结束后全部销毁。要让状态跨渲染存活，必须存在函数之外的地方。React 选中的位置是 Fiber 节点。

```js
// Fiber 节点上与 Hooks 相关的字段
fiber.memoizedState; // 指向第一个 hook 对象
fiber.updateQueue;   // 函数组件这里通常为 null，队列挂在每个 hook 上
```

`memoizedState` 这个名字容易误导。在类组件里它存的是 state 对象，在函数组件里它存的是**第一个 hook 对象**，不是 state 本身。真正的 state 在每个 hook 对象自己的 `memoizedState` 字段上。同一个字段名在两处含义不同，读源码时非常容易串。

## 一个 hook 对象的形状

每个 `useState`、`useEffect`、`useMemo` 调用都会在链表上占一个节点，节点的结构是统一的。

```js
// 简化后的 hook 对象
const hook = {
  memoizedState: null, // 这个 hook 当前的值
  baseState: null,     // 队列的基准状态，用于重算
  baseQueue: null,     // 上次渲染没处理完的更新
  queue: null,         // 更新队列，useState 与 useReducer 才有
  next: null           // 指向下一个 hook
};
```

`memoizedState` 的含义随 Hook 类型变化。`useState` 存的是值本身；`useReducer` 存的是当前 state；`useEffect` 存的是一个 effect 对象（含 `tag`、`create`、`destroy`、`deps`、`next`）；`useMemo` 存的是 `[value, deps]`；`useRef` 存的是 `{ current }`。同一个字段承载五种语义，这是为了省内存，代价是可读性。

`baseState` 与 `baseQueue` 是为「优先级跳过」准备的。一次更新里如果有低优先级的 update 被跳过，它的基础状态要记下来，等下次高优先级算完再从 `baseState` 重放这些被跳过的更新。没有并发的时候这两个字段基本等于 `memoizedState` 与 null。

`queue` 是 `useState` 与 `useReducer` 专有的，结构大致是：

```js
const queue = {
  pending: null,        // 指向最后一个 update，pending.next 是第一个
  dispatch: null,       // 就是 setState 函数本身
  lastRenderedReducer: basicStateReducer,
  lastRenderedState: 0
};
```

`pending` 是一个环形链表。新 update 进来时插到 `pending.next`，然后 `pending` 指向它，这样 `pending` 永远是最后一个，`pending.next` 永远是第一个。环形的好处是不需要同时维护头尾两个指针。

```mermaid
flowchart LR
    F["fiber.memoizedState"] --> H1["hook 1 useState"]
    H1 -->|"next"| H2["hook 2 useEffect"]
    H2 -->|"next"| H3["hook 3 useMemo"]
    H3 -->|"next"| N["null"]
    H1 -.->|"queue.pending"| U3["update 3"]
    U3 -.->|"next"| U1["update 1"]
    U1 -.->|"next"| U2["update 2"]
    U2 -.->|"next"| U3
    H2 -.->|"memoizedState"| E["effect 对象"]
    E -.->|"next"| E2["下一个 effect"]
```

图里上方是 hook 链表，方向上只有一个：`next`。下方是某个 hook 自己的更新队列，是环形的。两套链表不能混，一个是「第几个 Hook」，一个是「这个 Hook 被更新了几次」。

## 挂载：mountWorkInProgressHook

首次渲染时，`fiber.memoizedState` 为 null，每次 Hook 调用都会新建一个节点挂到链尾。

```js
function mountWorkInProgressHook() {
  const hook = {
    memoizedState: null,
    baseState: null,
    baseQueue: null,
    queue: null,
    next: null
  };

  if (workInProgressHook === null) {
    // 第一个 Hook，直接挂到 fiber 上
    currentlyRenderingFiber.memoizedState = workInProgressHook = hook;
  } else {
    // 后续 Hook，接到链尾并移动游标
    workInProgressHook = workInProgressHook.next = hook;
  }
  return workInProgressHook;
}
```

`workInProgressHook` 是一个模块级变量，充当「当前处理到第几个」的游标。它只在一次渲染期间有效，渲染结束会被重置为 null。这个游标的存在，正是顺序约束的根源：它不记录 Hook 的名字，只记录「现在是第几个」。

挂载阶段调用的是一组分派函数，由 `HooksDispatcherOnMount` 提供。

```js
const HooksDispatcherOnMount = {
  useState: mountState,
  useReducer: mountReducer,
  useEffect: mountEffect,
  useLayoutEffect: mountLayoutEffect,
  useMemo: mountMemo,
  useRef: mountRef,
  useContext: readContext
};
```

`useState` 与 `useReducer` 的实现几乎一样，唯一差别是一行。

```js
function mountState(initialState) {
  const hook = mountWorkInProgressHook();
  if (typeof initialState === 'function') {
    initialState = initialState();
  }
  hook.memoizedState = hook.baseState = initialState;

  const queue = {
    pending: null,
    dispatch: null,
    lastRenderedReducer: basicStateReducer,
    lastRenderedState: initialState
  };
  hook.queue = queue;

  const dispatch = (queue.dispatch = dispatchSetState.bind(null, currentlyRenderingFiber, queue));
  return [hook.memoizedState, dispatch];
}

function mountReducer(reducer, initialArg, init) {
  const hook = mountWorkInProgressHook();
  const initialState = init !== undefined ? init(initialArg) : initialArg;
  hook.memoizedState = hook.baseState = initialState;

  const queue = {
    pending: null,
    dispatch: null,
    lastRenderedReducer: reducer,   // 只有这一行不同
    lastRenderedState: initialState
  };
  hook.queue = queue;

  const dispatch = (queue.dispatch = dispatchSetState.bind(null, currentlyRenderingFiber, queue));
  return [hook.memoizedState, dispatch];
}
```

`basicStateReducer` 就是 `useState` 这层语法糖的本体。

```js
function basicStateReducer(state, action) {
  return typeof action === 'function' ? action(state) : action;
}
```

所以 `useState` 本质上是「reducer 为 `basicStateReducer` 的 `useReducer`」。这也解释了为什么 `useState` 的 setter 支持函数式更新：函数形态的 action 会被 `basicStateReducer` 识别并调用，参数是上一次的 state。反过来，如果你传一个函数进去又希望它被当作值存起来，必须包一层 `() => fn`，否则会被当成 updater 执行。

`dispatch` 是通过 `bind` 预绑定了 `currentlyRenderingFiber` 与 `queue` 的新函数。每次渲染都会创建一个新的 `dispatch`，这是 `useCallback` 包 `setState` 没有意义的原因之一，因为 `setState` 本身的引用每次渲染都变，包了也是白包。

## 更新：updateWorkInProgressHook

第二次渲染开始，`currentlyRenderingFiber` 是新的 workInProgress 节点，它的 `memoizedState` 是 null，但它的 `alternate` 指向 current，current 上有上一次建好的链表。

`updateWorkInProgressHook` 的任务就是「沿着 current 的链表往前走，把每个节点复制到新链表上」。

```js
function updateWorkInProgressHook() {
  let nextCurrentHook;
  if (currentHook === null) {
    // 第一个 Hook：从 alternate 上取链表头
    const current = currentlyRenderingFiber.alternate;
    nextCurrentHook = current !== null ? current.memoizedState : null;
  } else {
    // 后续 Hook：沿着 next 走
    nextCurrentHook = currentHook.next;
  }

  let nextWorkInProgressHook;
  if (workInProgressHook === null) {
    // 新链表还没开始建
    nextWorkInProgressHook = currentlyRenderingFiber.memoizedState;
  } else {
    nextWorkInProgressHook = workInProgressHook.next;
  }

  if (nextWorkInProgressHook !== null) {
    // 复用已经建好的节点（上一次渲染被中断重来时会出现）
    workInProgressHook = nextWorkInProgressHook;
    nextWorkInProgressHook = workInProgressHook.next;
    currentHook = nextCurrentHook;
  } else {
    // 新建一个，字段从 current 搬过来
    if (nextCurrentHook === null) {
      throw new Error('Rendered more hooks than during the previous render.');
    }
    currentHook = nextCurrentHook;
    const newHook = {
      memoizedState: currentHook.memoizedState,
      baseState: currentHook.baseState,
      baseQueue: currentHook.baseQueue,
      queue: currentHook.queue,
      next: null
    };
    if (workInProgressHook === null) {
      currentlyRenderingFiber.memoizedState = workInProgressHook = newHook;
    } else {
      workInProgressHook = workInProgressHook.next = newHook;
    }
  }
  return workInProgressHook;
}
```

这段代码里有两个游标，作用完全不同。

`currentHook` 走在旧链表上，指向「上一次渲染时第 N 个 Hook」。`workInProgressHook` 走在新链表上，指向「这次渲染的第 N 个 Hook」。两者永远同时前进一格，靠的就是「第几个」这个位置对应关系。

`nextCurrentHook === null` 时的报错就是那句著名的 `Rendered more hooks than during the previous render.`。它的触发条件是：这次渲染调用了比上次更多的 Hook，走到第 N 个时旧链表已经到底了。

反向的情况由另一个地方报错。如果这次渲染调用的 Hook 比上次少，`updateWorkInProgressHook` 走完 `useState` 就不再被调用，新链表会比旧链表短，React 在渲染结束后检查 `workInProgressHook` 与 `currentHook` 是否都已走到末尾，不齐就抛 `Rendered fewer hooks than expected.`。

注意 `queue` 在新节点上是直接复用的同一个对象引用，不是深拷贝。所以 `queue.pending` 里积累的 update 在两棵树之间共享，这是正确的：队列描述的是「用户想做什么」，是输入，不是渲染结果。

`memoizedState` 则是复制值。旧节点上的是上次算出的结果，新节点上先复制一份作为起点，等 `updateReducer` 消费完队列后再覆盖。

## 队列：环形链表与优先级跳过

`updateReducer` 是更新阶段真正干活的地方。

```js
function updateReducer(reducer, initialArg, init) {
  const hook = updateWorkInProgressHook();
  const queue = hook.queue;
  queue.lastRenderedReducer = reducer;

  const current = currentHook;
  let baseQueue = current.baseQueue;

  // 把 pending 里的新 update 接到 baseQueue 后面
  const pendingQueue = queue.pending;
  if (pendingQueue !== null) {
    if (baseQueue !== null) {
      // 两条环形链表拼接
      const baseFirst = baseQueue.next;
      const pendingFirst = pendingQueue.next;
      baseQueue.next = pendingFirst;
      pendingQueue.next = baseFirst;
    }
    current.baseQueue = baseQueue = pendingQueue;
    queue.pending = null;
  }

  if (baseQueue !== null) {
    const first = baseQueue.next;
    let newState = current.baseState;
    let newBaseState = null;
    let newBaseQueueFirst = null;
    let newBaseQueueLast = null;
    let update = first;

    do {
      const updateLane = update.lane;
      if (!isSubsetOfLanes(renderLanes, updateLane)) {
        // 优先级不够，这个 update 被跳过
        const clone = { lane: updateLane, action: update.action, eagerReducer: update.eagerReducer, eagerState: update.eagerState, next: null };
        if (newBaseQueueLast === null) {
          newBaseQueueFirst = newBaseQueueLast = clone;
          newBaseState = newState;
        } else {
          newBaseQueueLast = newBaseQueueLast.next = clone;
        }
      } else {
        // 优先级够，消费它
        if (newBaseQueueLast !== null) {
          // 前面有被跳过的，这个也要记进 baseQueue，保证后续能重放
          const clone = { lane: NoLane, action: update.action, eagerReducer: update.eagerReducer, eagerState: update.eagerState, next: null };
          newBaseQueueLast = newBaseQueueLast.next = clone;
        }
        const action = update.action;
        newState = reducer(newState, action);
      }
      update = update.next;
    } while (update !== null && update !== first);

    if (newBaseQueueLast === null) {
      newBaseState = newState;
    } else {
      newBaseQueueLast.next = newBaseQueueFirst;
    }

    if (newState !== hook.memoizedState) {
      // 值变了，标记有更新
      markWorkInProgressReceivedUpdate();
    }
    hook.memoizedState = newState;
    hook.baseState = newBaseState;
    hook.baseQueue = newBaseQueueLast;
    queue.lastRenderedState = newState;
  }

  return [hook.memoizedState, queue.dispatch];
}
```

这段是整个 Hooks 里最绕的部分，核心是「跳过与重放」。

低优先级的 update 被跳过时不能丢，要克隆一份挂到 `baseQueue` 上，`baseState` 停在跳过之前的那个值。等下一次更高优先级的渲染到来，从 `baseState` 出发把这些克隆的 update 重新算一遍，结果才正确。如果不做这件事，`useState` 在并发模式下会出现「值跳变」或者「更新丢失」。

`markWorkInProgressReceivedUpdate` 这一句也很关键。它把 `didReceiveUpdate` 置为 true，于是这个组件不会被 `bailout` 跳过，会真的重新渲染。如果算出来的 state 与原来相等，就不标记，组件走 bailout，省一次渲染。这就是「setState 传相同值不触发渲染」的底层机制。

更早一层还有 `dispatchSetState` 的短路。

```js
function dispatchSetState(fiber, queue, action) {
  const lane = requestUpdateLane(fiber);
  const update = { lane, action, hasEagerState: false, eagerState: null, next: null };

  if (isRenderPhaseUpdate(fiber)) {
    enqueueRenderPhaseUpdate(queue, update);
  } else {
    const alternate = fiber.alternate;
    if (fiber.lanes === NoLanes && (alternate === null || alternate.lanes === NoLanes)) {
      // 队列为空，可以提前算一次结果
      const lastRenderedReducer = queue.lastRenderedReducer;
      const currentState = queue.lastRenderedState;
      const eagerState = lastRenderedReducer(currentState, action);
      update.hasEagerState = true;
      update.eagerState = eagerState;
      if (is(eagerState, currentState)) {
        // 结果相同，直接返回，不调度渲染
        return;
      }
    }
    enqueueConcurrentHookUpdate(fiber, queue, update, lane);
    scheduleUpdateOnFiber(fiber, lane, eventTime);
  }
}
```

这个 `eagerState` 短路是性能优化。队列为空且值与当前相等时，`dispatchSetState` 在入队前就短路；一旦已入队，同批次后续的同值更新不再走 eager 判断，最终只渲染一次。是否相等用 `Object.is` 判断，短路发生在入队之前，而不是「第三次」。

## 顺序约束的真正原因

现在可以解释那条规则了。React 官方文档说 Hook 只能在顶层调用，不能在条件、循环、嵌套函数里调用。很多人的理解是「React 记住了调用顺序，所以顺序要稳定」，这个说法半对，容易导向错误的结论。

真正的机制是：React 不记录 Hook 的名字，只记录「你是第几个」。更新阶段遍历旧链表，取第 N 个节点的值给第 N 次 Hook 调用使用。位置是唯一标识。

```js
// 错误写法
function Counter({ enabled }) {
  const [count, setCount] = useState(0);
  if (enabled) {
    const [step, setStep] = useState(1); // 条件调用
  }
  const [name, setName] = useState('a');
  return null;
}
```

第一次渲染 `enabled` 为 true，链表是三个节点：`count`、`step`、`name`。

第二次渲染 `enabled` 变成 false，实际调用只有两个：第一个 `useState` 拿链表的第 1 个节点，值正确；第二个 `useState`（本意是 `name`）拿的是链表的第 2 个节点，而那个节点属于 `step`。于是 `name` 的初值变成了 1，`setName` 也变成了 `setStep` 那个 dispatch，它的 reducer 与队列全是 `step` 的。

数量恰好相等而只是位置平移时，结果不会报错，而是静默地拿到错误的值与错误的 setter，这比报错更难排查，因为类型上可能都对；本例里数量变少，本帧渲染结束就会抛错，不会静默成功。

再往下还有一层后果。第二次渲染只调用了两个 Hook，新链表只建了两个节点，旧链表有三个。渲染结束时 React 检查到数量不一致，抛出 `Rendered fewer hooks than expected.`。所以条件 Hook 往往在第二次渲染才炸，第一次完全正常，这也是它难以在开发阶段暴露的原因。

| 写法 | 是否合法 | 后果 |
|---|---|---|
| 顶层直接调用 | 合法 | 位置稳定，链表一一对应 |
| `if` 里调用 | 非法 | 位置错位，读到别的 Hook 的值；数量不一致时抛错 |
| `for` 循环里调用 | 非法 | 循环次数变化导致数量变化 |
| 嵌套函数里调用 | 非法 | 调用时机不确定，可能不在渲染期间 |
| `try/catch` 里调用 | 非法 | 同上，且吞异常会破坏链表状态 |
| 自定义 Hook 顶层调用 | 合法 | 自定义 Hook 内部也必须遵守同样规则 |
| 提前 return 之后调用 | 非法 | 后续 Hook 被跳过，数量变少 |

`eslint-plugin-react-hooks` 的 `rules-of-hooks` 规则做静态检测，能覆盖绝大多数条件与循环调用。它靠 AST 判断 Hook 调用是否位于函数组件或自定义 Hook 的顶层。覆盖不到的情况有两类：动态拼接的调用（把 `useState` 赋给变量再调用），以及跨文件的 Hook 包装。前者很少见，后者需要靠 code review。

还有一种容易忽略的违规：在 `useEffect` 里调用 Hook。这不会触发数量检查，因为 effect 执行时已经不在渲染期间，`currentlyRenderingFiber` 是 null，直接抛 `Invalid hook call`。这个错误信息比数量不匹配清晰得多，属于幸运的一类。

## 项目难点与解决方案

### 难点一：抽了个自定义 Hook，加上之后偶发白屏

**现状**：一个列表页在加了「滚动位置记忆」的自定义 Hook 之后，切换筛选条件时偶发白屏，控制台报 `Rendered fewer hooks than expected.`

**原因**：自定义 Hook 内部写了一个 `if (shouldRestore) { useEffect(...) }`，本意是只在需要恢复时注册监听。首次进入时 `shouldRestore` 为 true，注册了；切筛选后为 false，这个 `useEffect` 被跳过，后续 Hook 的位置整体前移一位，数量也少了一个。

**解法**：把条件判断移到 Hook 内部，Hook 本身无条件调用。`useEffect(() => { if (!shouldRestore) return; ... }, [shouldRestore])`。这样位置与数量都稳定，条件只在回调里生效。改完再全项目搜一遍 `if (` 后面紧跟 `use` 的写法，这类问题往往不止一处。

### 难点二：setState 之后立刻读 state 拿到旧值

**现状**：表单提交时先 `setSubmitting(true)`，紧接着读 `submitting` 判断是否重复提交，永远是 false，导致重复请求。

**原因**：`setState` 不修改当前这次渲染闭包里的 `submitting`，它只是往队列里塞一个 update 并调度下一次渲染。当前函数体里的 `submitting` 是这次渲染开始时捕获的常量，整个函数执行期间不变。

**解法**：不要用 state 做同步的互斥判断，改用 `useRef`，`ref.current` 是可变对象，赋值立刻可读。或者在提交入口处用防抖与禁用按钮双重保险。另一个常见解法是把判断放进 `setSubmitting` 的函数式更新里，但那样只能在 updater 内部判断，拿不到「要不要发请求」的返回值，所以 `useRef` 更直接。

### 难点三：Hook 数量随数据变化，列表项一多就报错

**现状**：一个动态表单，每个字段用一个 `useState` 管理，字段数量由后端配置决定。配置从五项变成三项后，页面直接崩。

**原因**：在 `fields.map` 里调用 `useState`，Hook 数量等于字段数。字段数变化，Hook 数量跟着变，链表长度对不上，更新阶段遍历到一半就抛错。

**解法**：把「多个 state」合并成一个对象或数组，用一个 `useState` 管理整个表单值，更新时用展开运算符合并。如果单个字段需要独立校验，把字段抽成子组件，每个子组件内部各自调用一次 `useState`，这样 Hook 数量由组件结构决定，与数据量解耦。这条原则可以概括成：Hook 数量必须是编译期可确定的常量。

## 面试考点精讲

### 题目1：函数组件没有实例，useState 的值存在哪里，第二次渲染怎么拿到的？

**【标准答案】**
> 存在 Fiber 节点上的一条单向链表里，每个 Hook 占一个节点，第二次渲染沿着链表按位置取值。

① **存储位置**：`fiber.memoizedState` 指向链表的第一个 hook 对象。注意它不是 state 本身，真正的值在每个 hook 自己的 `memoizedState` 字段上。同一个字段名在两处含义不同，这是读源码时最容易串的地方。

② **节点的形状**：每个节点有 `memoizedState`（当前值）、`baseState`（基准值）、`baseQueue`（未处理完的更新）、`queue`（更新队列）、`next`（下一个节点）。`useState`、`useEffect`、`useMemo` 共用这个结构，只是 `memoizedState` 里放的东西不同。

③ **挂载与更新的分工**：挂载时 `mountWorkInProgressHook` 新建节点挂到链尾；更新时 `updateWorkInProgressHook` 沿着 `current` 的链表走，为每个位置复制一个新节点，字段值从旧节点搬过来。

④ **为什么不是 Map**：用 Map 需要给每个 Hook 一个稳定的 key，而 Hook 在源码里没有名字，只能靠调用顺序。链表加游标的方案省掉了 key 的分配与查找，代价是顺序必须稳定，这就是条件调用被禁的根本原因。

**【机制串联】**
首次渲染 `mountWorkInProgressHook` 建链表 → 值写入各节点 `memoizedState` → 更新时 `updateWorkInProgressHook` 沿 `alternate` 的链表逐位复制 → `updateReducer` 消费队列算新值 → 写回新节点。

**【场景延伸】**
- 面试官问同一组件渲染两次，Fiber 是同一个吗。答：不是，workInProgress 是新节点，但 `alternate` 指向旧的，链表通过 `alternate` 传递。
- 面试官问 Hook 的 state 会不会随组件卸载丢失。答：会，卸载时 Fiber 被回收，链表一起没了，重新挂载从初始值开始。
- 面试官问多个函数组件共用同一段 Hook 代码会不会串。答：不会，每个组件有自己的 Fiber，链表互不相通，这是 Hook 能复用的基础。

**【追问】**
- `fiber.memoizedState` 在类组件里存什么。答：存类实例的 state 对象，与函数组件的语义完全不同。
- 为什么每次渲染 `dispatch` 都是新函数。答：`dispatchSetState.bind` 在每次渲染时重新执行，绑定的 fiber 与 queue 是当次的，所以引用必然变化。
- 链表会不会无限增长。答：不会，长度等于这次渲染调用的 Hook 数量，与更新次数无关。

**【易错】** 以为 `fiber.memoizedState` 存的是 state 值，实际存的是第一个 hook 对象，取值要多走一层。

### 题目2：为什么 Hook 不能写在条件或循环里，违反了会怎样？

**【标准答案】**
> 因为 Hook 的身份由调用位置决定，位置一变，第 N 次调用就会读到第 N 个旧节点的值，静默错位。

① **位置即身份**：更新阶段 `updateWorkInProgressHook` 用两个游标同步前进，`currentHook` 走旧链表、`workInProgressHook` 走新链表，两者靠「第几个」对应。React 没有记录 Hook 的名字，也没有 key 可以查。

② **错位的具体表现**：条件跳过一个 Hook 后，后面的 Hook 整体前移一位，`useState` 拿到的是上一个 Hook 的值，setter 也是上一个 Hook 的 dispatch，reducer 与队列全错。类型上可能完全合法，不会报错。

③ **数量不一致才报错**：如果这次调用的 Hook 比上次少，渲染结束时检查到新旧链表长度不同，抛 `Rendered fewer hooks than expected.`；比上次多则走到链表末尾时抛 `Rendered more hooks than during the previous render.`。所以条件 Hook 往往第二次渲染才炸。

④ **正确做法**：条件写在 Hook 的回调内部，Hook 本身无条件调用。需要条件逻辑时用 `useEffect` 里的 early return、`useMemo` 里的分支计算，而不是跳过整个 Hook。Hook 数量必须是编译期可确定的常量。

**【机制串联】**
渲染期间 `workInProgressHook` 游标逐次前进 → 第 N 次 Hook 调用取旧链表第 N 个节点 → 条件跳过导致 N 与真实意图错位 → 渲染结束校验长度 → 不一致抛错。

**【场景延伸】**
- 面试官问循环里调用 Hook 但次数固定可以吗。答：技术上能跑，但只要次数有一次变化就崩，属于埋雷，静态检查也会报。
- 面试官问自定义 Hook 里能不能有条件。答：不能，自定义 Hook 内部同样按位置对应，规则与组件内完全一致。
- 面试官问 Early return 之后还有 Hook 会怎样。答：后面的 Hook 被跳过，数量变少，触发 fewer hooks 报错。

**【追问】**
- ESLint 能查出所有违规吗。答：能查出绝大多数直接的条件与循环调用，查不出把 Hook 赋给变量后动态调用的写法。
- 为什么 React 不设计成按名字匹配。答：函数组件没有稳定的名字可用，压缩混淆后变量名会变，用位置是唯一可靠且零成本的方案。
- 热更新时 Hook 数量变化会怎样。答：开发环境会报错并提示重新挂载，生产环境不会发生，因为代码已固定。

**【易错】** 以为「顺序稳定就行」，于是在 `if` 里调用但保证两次都执行，实际上任何条件分支都可能因为 props 变化而走到另一条路径。

### 题目3：并发模式下 setState 的更新队列是怎么保证不丢更新的？

**【标准答案】**
> 用环形链表存 update，被低优先级跳过的部分克隆进 `baseQueue` 与 `baseState` 一起保留，下次从基准状态重放。

① **环形链表**：`queue.pending` 指向最后一个 update，`pending.next` 是第一个。新 update 插到 `pending.next` 位置再移动 `pending`，头尾用一个指针维护，省掉一个字段。

② **正常消费**：`updateReducer` 从 `baseQueue.next` 开始遍历，用 `lastRenderedReducer` 逐个算出新 state，走完一圈得到最终值，写回 `hook.memoizedState`。

③ **跳过与保留**：遍历时用 `isSubsetOfLanes(renderLanes, update.lane)` 判断优先级，不够的 update 不消费，克隆一份挂到新的 `baseQueue`，`baseState` 停在跳过前的值。这样这次渲染只反映高优先级的部分。

④ **重放**：下一次渲染处理低优先级时，从 `baseState` 出发把 `baseQueue` 里的克隆重算一遍，结果与「一次性按顺序全算」等价。代价是被跳过的 update 会被计算两次，但正确性得以保证。

**【机制串联】**
`dispatchSetState` 入队 → `scheduleUpdateOnFiber` 调度 → `updateReducer` 遍历环形链表 → 优先级够的消费、不够的克隆进 `baseQueue` → 写回 `memoizedState` 与 `baseState` → 下次渲染从 `baseState` 重放。

**【场景延伸】**
- 面试官问 eagerState 是什么。答：队列为空时提前用 reducer 算一次结果，若与当前值 `Object.is` 相等就直接返回不调度，这是连续设同值只渲染一次的原因。
- 面试官问函数式更新为什么能拿到最新值。答：updater 是在 `updateReducer` 遍历时执行的，参数是当时的累计 state，不是渲染闭包里的旧值。
- 面试官问队列会不会因为渲染被丢弃而丢 update。答：不会，队列挂在 hook 上且两棵树共享同一个 queue 引用，渲染丢弃不影响队列内容。

**【追问】**
- `baseState` 与 `memoizedState` 什么时候不同。答：有低优先级 update 被跳过时，`baseState` 落后于 `memoizedState`。
- 为什么 `lastRenderedReducer` 要在每次渲染时更新。答：`useState` 与 `useReducer` 可能在同一位置交替使用，必须用当次传入的 reducer 保证行为一致。
- 多个 update 合并会丢中间态吗。答：不会，逐个执行，但只有最终值会触发一次渲染，中间态不可观测。

**【易错】** 以为跳过的 update 被丢弃了，实际上它们被克隆进 `baseQueue` 等待重放，丢的只是「这次渲染的可见性」。

## API 速览

| 名称 | 所属 | 作用 |
|---|---|---|
| `fiber.memoizedState` | Fiber 对象 | 函数组件里指向第一个 hook |
| `mountWorkInProgressHook` | `ReactFiberHooks.js` | 挂载阶段新建 hook 节点并挂到链尾 |
| `updateWorkInProgressHook` | `ReactFiberHooks.js` | 更新阶段沿旧链表逐位复制 |
| `HooksDispatcherOnMount` | `ReactFiberHooks.js` | 挂载阶段的分派表 |
| `HooksDispatcherOnUpdate` | `ReactFiberHooks.js` | 更新阶段的分派表 |
| `mountState` / `mountReducer` | `ReactFiberHooks.js` | 初始化 state 与队列，仅 reducer 一行不同 |
| `basicStateReducer` | `ReactFiberHooks.js` | `useState` 的 reducer，处理函数式更新 |
| `dispatchSetState` | `ReactFiberHooks.js` | setter 本体，含 eagerState 短路 |
| `updateReducer` | `ReactFiberHooks.js` | 遍历队列、按优先级消费、维护 baseQueue |
| `queue.pending` | hook 队列 | 环形链表尾指针，`pending.next` 为头 |
| `baseState` / `baseQueue` | hook 对象 | 被跳过更新的重放基准 |
| `markWorkInProgressReceivedUpdate` | `ReactFiberHooks.js` | 值变化时阻止 bailout |

## Demo 简单示例

下面这段代码用三十行模拟 hook 链表的挂载与更新，能直接看到「按位置取值」的机制。

```js
let currentFiber = null;
let workInProgressHook = null;
let currentHook = null;

function renderWithHooks(fiber, render) {
  currentFiber = fiber;
  workInProgressHook = null;
  currentHook = null;
  fiber.memoizedState = null;
  const children = render();
  currentFiber = null;
  return children;
}

function mountHook(init) {
  const hook = { memoizedState: init, queue: null, next: null };
  if (workInProgressHook === null) {
    currentFiber.memoizedState = workInProgressHook = hook;
  } else {
    workInProgressHook = workInProgressHook.next = hook;
  }
  return hook;
}

function updateHook() {
  const current = currentFiber.alternate;
  const nextCurrent = currentHook === null ? current.memoizedState : currentHook.next;
  if (!nextCurrent) throw new Error('Rendered more hooks than during the previous render.');
  currentHook = nextCurrent;
  const hook = { memoizedState: nextCurrent.memoizedState, queue: nextCurrent.queue, next: null };
  if (workInProgressHook === null) {
    currentFiber.memoizedState = workInProgressHook = hook;
  } else {
    workInProgressHook = workInProgressHook.next = hook;
  }
  return hook;
}

function useState(init) {
  const isMount = currentFiber.alternate === null || currentFiber.alternate.memoizedState === null;
  const hook = isMount ? mountHook(init) : updateHook();
  const setState = (v) => { hook.memoizedState = typeof v === 'function' ? v(hook.memoizedState) : v; };
  return [hook.memoizedState, setState];
}

// 第一次渲染
const fiberA = { alternate: null, memoizedState: null };
let setA;
renderWithHooks(fiberA, () => {
  const [a, sa] = useState(1);
  const [b, sb] = useState(2);
  setA = sa;
  return [a, b];
});
console.log(fiberA.memoizedState.memoizedState, fiberA.memoizedState.next.memoizedState); // 1 2

// 模拟更新
setA(10);
const fiberB = { alternate: fiberA, memoizedState: null };
renderWithHooks(fiberB, () => {
  const [a] = useState(1);
  const [b] = useState(2);
  return [a, b];
});
console.log(fiberB.memoizedState.memoizedState, fiberB.memoizedState.next.memoizedState); // 10 2
```

把更新那次渲染里的第二个 `useState` 用 `if (false)` 包起来，再跑一次，就会看到挂载阶段建了两个节点、更新阶段只用一个，取到的值仍然是第一个节点的，第二个节点被静默丢弃。这就是条件调用在真实 React 里触发 `fewer hooks` 报错的最小复现。

## 参考文档

- [React 官方文档：Hook 规则](https://react.dev/reference/rules/rules-of-hooks)
- [React 官方文档：useState](https://react.dev/reference/react/useState)
- [React 官方文档：useReducer](https://react.dev/reference/react/useReducer)
- [React 源码：ReactFiberHooks.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberHooks.js)
- [React 源码：ReactFiberHooks 中的 dispatcher](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberHooks.js#L300)
- [ESLint 插件：react-hooks](https://www.npmjs.com/package/eslint-plugin-react-hooks)
- [React 官方博客：Hooks 的设计动机](https://react.dev/blog/2018/10/23/react-v-16-7)

## 总结

函数组件的状态存在于 Fiber 上的一条单向链表里，每个 Hook 占一个节点，`fiber.memoizedState` 指向链头。挂载时新建节点，更新时沿 `alternate` 逐位复制，靠游标 `workInProgressHook` 记录「现在是第几个」。

Hook 的身份就是位置，没有名字也没有 key。所以条件、循环、提前 return 都会让位置错位，表现是静默读到别的 Hook 的值，或者在数量不一致时抛错。规则的本质是「数量与顺序在每次渲染中必须完全一致」。

`useState` 是 `useReducer` 的语法糖，reducer 是 `basicStateReducer`。更新队列是环形链表，低优先级的 update 被跳过时克隆进 `baseQueue`，下次从 `baseState` 重放。`eagerState` 让「设同一个值」连调度都不发生。理解了这三层，并发模式下那些「值没更新」「更新丢了」的疑问基本都能自己解释。

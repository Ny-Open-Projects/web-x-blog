# 深入前端: React18-lane 优先级模型与可中断渲染

> React 18 把优先级从「一个不断增长的过期时间」改成了「一组二进制位」。这个改动看起来只是换了个数据结构，实际解决了一个根本问题：一次更新可以同时属于多个优先级。位上的一位代表一类工作，位运算让「合并、判断、取最高」全部变成常数时间。

## 纲要

- 从过期时间到 lane
  - 数字比较模型的两个死结
  - 位掩码为什么能表达「同时属于多个」
- 31 位的物理约束
  - 为什么不用第 32 位
  - 位越低优先级越高
- 四个基本操作与取最低位
  - `mergeLanes` 合并
  - `includesSomeLane` 判断交集
  - `isSubsetOfLanes` 判断包含
  - `getHighestPriorityLane` 取最高
  - `getLowestPriorityLane` 取最低（18.2 未导出，辅助写法）
- 优先级从哪来
  - `requestUpdateLane` 与事件类型
  - transition 的 lane 池
  - legacy 模式为什么只有同步
- 调度：`ensureRootIsScheduled`
  - 回调优先级比较与复用
  - 同步 lane 走微任务
  - 并发 lane 走 Scheduler
- 时间切片怎么切
  - 5 毫秒的帧预算
  - `shouldYield` 与 `MessageChannel`
  - 小根堆与任务排序
- 中断与恢复
  - `workLoopConcurrent` 的循环条件
  - 中断后如何判断能否复用
  - 饥饿与过期
- 项目难点与解决方案
- 面试考点精讲
- API 速览 / Demo 简单示例 / 参考文档 / 总结

## 从过期时间到 lane

React 16 的并发模型用 `expirationTime` 表示优先级：一个数字，越小越紧急。每次更新算出一个过期时间，调度时取最小的那个先执行。这套模型能跑，但有两个死结。

第一个死结是「优先级不可合并」。一次更新只有一个数字。如果某个组件同时收到一个用户输入的更新与一个数据请求回来的更新，这两个更新属于不同优先级，但挂在同一个 Fiber 上时，只能选一个数字代表整批工作。要么整体按高优先级处理（浪费），要么拆成两次渲染（丢批处理收益）。

第二个死结是「判断成本随队列增长」。要问「这个 Fiber 上有没有高优先级的更新」，得遍历它所有的 update 逐个比较数字。队列长的时候，这个判断本身就很贵。

lane 用位掩码解决这两个问题。一个 32 位整数里，每一位代表一个优先级档位。合并两个优先级就是按位或，判断有没有交集就是按位与，取最高的那个就是取最低的非零位。全部是单条 CPU 指令。

```js
// 合并：两个优先级同时挂着
const merged = laneA | laneB;

// 判断：这批 lanes 里有没有我需要的那一档
const has = (lanes & targetLane) !== NoLanes;

// 取最高：优先级越高位越低，取最低的非零位
const highest = lanes & -lanes;
```

最后一行值得单独解释。对一个正整数取负，等价于按位取反再加一，结果是「保留最低位的 1，其余位全部清零」。所以 `lanes & -lanes` 得到的正好是数值最小的那个非零位，也就是优先级最高的那一档。这个技巧在 `getHighestPriorityLane` 里就一行。

## 31 位的物理约束

JavaScript 的位运算按 32 位有符号整数执行。最高位是符号位，参与运算会变成负数，判断逻辑全部失效。所以可用的是低 31 位。

```js
export const TotalLanes = 31;
export const NoLanes = 0b0000000000000000000000000000000;
export const SyncLane = 0b0000000000000000000000000000001;
export const InputContinuousLane = 0b0000000000000000000000000000100;
export const DefaultLane = 0b0000000000000000000000000010000;
export const OffscreenLane = 0b0100000000000000000000000000000;
```

位的顺序与直觉相反：`SyncLane` 是最低位 `0b1`，数值最小，优先级最高；`OffscreenLane` 是第 30 位，数值最大，优先级最低。原因就在于 `lanes & -lanes` 这个取最高的算法，它取的是最低非零位，所以「优先级高」必须对应「位低」。

| lane | 位 | 语义 | 典型来源 |
|---|---|---|---|
| `SyncLane` | 0 | 同步，不可中断 | `flushSync`、离散事件 |
| `InputContinuousLane` | 2 | 连续输入 | `mousemove`、`scroll`、拖拽 |
| `DefaultLane` | 4 | 默认 | 请求回调、`setTimeout` |
| `TransitionHydrationLane` | 5 | 过渡水合镜像档 | 服务端渲染 |
| `TransitionLanes` | 6 至 21 | 过渡，可被打断 | `startTransition`、`useDeferredValue` |
| `RetryLanes` | 22 至 26 | 重试 | Suspense 重试 |
| `SelectiveHydrationLane` | 27 | 选择性水合 | 服务端渲染 |
| `IdleHydrationLane` | 28 | 空闲水合镜像档 | 服务端渲染 |
| `IdleLane` | 29 | 空闲 | `requestIdleCallback` 类场景 |
| `OffscreenLane` | 30 | 离屏 | 预渲染隐藏子树 |

位 1、3、5、28 的 `Hydration` 结尾档位是水合专用的镜像档位（`InputContinuousHydrationLane`、`DefaultHydrationLane`、`TransitionHydrationLane`、`IdleHydrationLane`），目的是让水合工作与普通更新分开调度，避免水合把用户交互卡住。读 `0b` 常量时要按这张表对齐，不能把 `TransitionHydrationLane`（位 5）当成 `TransitionLane1`（位 6）。

`TransitionLanes` 不是一个位，是 16 个位的集合。每次 `startTransition` 在池子里按环形游标取下一个位，转完一圈从头再来；实现不检测某位是否已被占用，也没有归还动作。这样做的原因是：同一个 transition 里的多次更新应该属于同一个 lane，才能被合并成一次渲染；而不同的 transition 之间又应该互相独立。一个位不够表达这种多实例语义，所以用一组位轮转。

## 四个基本操作与取最低位

lane 的核心逻辑建立在 React 18.2 源码实际导出的四个函数上，全部是位运算；「取最低优先级」是同样思路的辅助写法，18.2 并没有导出这个函数，下面一并列出来。

```js
// 合并两组 lanes
function mergeLanes(a, b) {
  return a | b;
}

// 两组 lanes 有没有交集
function includesSomeLane(a, b) {
  return (a & b) !== NoLanes;
}

// subset 是不是 set 的子集
function isSubsetOfLanes(set, subset) {
  return (set & subset) === subset;
}

// 取最高优先级（最低非零位）
function getHighestPriorityLane(lanes) {
  return lanes & -lanes;
}

// 取最低优先级（最高非零位）；React 18.2 未导出，只在需要时自己写
function getLowestPriorityLane(lanes) {
  const index = 31 - Math.clz32(lanes);
  return index < 0 ? NoLanes : 1 << index;
}
```

`Math.clz32` 返回前导零个数，`31 - clz32` 就是最高非零位的下标，再左移回去得到那一位。空集时 `clz32(0)` 为 32，`index` 为 -1，必须按 `index < 0` 判空并返回 `NoLanes`；写成 `lanes < 0` 永远为假（Lanes 恒非负），会让空集返回 `-2147483648`。该函数按调用约定只在 lanes 非空时传入，但保留这层守卫更稳。取最低优先级在「让最不紧急的先跑」这类场景用得到，比如空闲任务的选择。

`isSubsetOfLanes` 与 `includesSomeLane` 的区别很关键。前者问的是「这次要处理的工作是不是完全覆盖了某批更新」，后者问的是「有没有沾边」。`updateReducer` 里判断某个 update 能不能在本次渲染中消费，用的是 `isSubsetOfLanes`，要求渲染的 lanes 完全包含 update 的 lane，否则就得跳过。

## 优先级从哪来

优先级不是凭空定的，它由「谁触发了这次更新」决定。`requestUpdateLane` 是唯一的入口。

```js
function requestUpdateLane(fiber) {
  const mode = fiber.mode;
  if ((mode & ConcurrentMode) === NoMode) {
    // legacy 模式：一律同步
    return SyncLane;
  } else if ((executionContext & RenderContext) !== NoContext && workInProgressRoot !== null) {
    // 渲染期间产生的更新，复用当前渲染的 lanes
    return workInProgressRootRenderLanes;
  }

  const updateLane = getCurrentUpdatePriority();
  if (updateLane !== NoLane) {
    return updateLane;
  }

  const eventLane = getCurrentEventPriority();
  return eventLane;
}
```

`getCurrentEventPriority` 依赖事件系统在派发时设置的值。对应关系大致是：

| 事件类型 | 优先级 | 得到的 lane |
|---|---|---|
| `click`、`keydown`、`input` | `DiscreteEventPriority` | `SyncLane` |
| `mousemove`、`scroll`、`drag` | `ContinuousEventPriority` | `InputContinuousLane` |
| 请求回调、定时器 | `DefaultEventPriority` | `DefaultLane` |
| 预渲染、离屏 | `IdleEventPriority` | `IdleLane` |

`click` 之所以是同步，是因为点击必须有即时反馈，让出主线程会导致按钮看起来没反应。`mousemove` 是连续输入，可以稍微延后但不能太晚，所以给了中间一档。

`startTransition` 走另一条路。它不读事件优先级，而是从 transition 池里领一个位：

```js
function requestTransitionLane() {
  if (currentEntangledActionThenable !== null) {
    return currentEntangledLane;
  }
  const lane = getNextLanesToEntangle();
  if (lane === NoLane) {
    return claimNextTransitionLane();
  }
  return lane;
}
```

`claimNextTransitionLane` 的实现是 `nextTransitionLane <<= 1` 的轮转分配，超出 `TransitionLanes` 掩码就回到最低位，全程不检测某位是否被占用，也没有归还动作。并发 transition 超过 16 个时会复用同一位，表现为被合并成同一次渲染，而不是「数量被限制在池子大小」。

## 调度：ensureRootIsScheduled

拿到 lane 之后，更新被塞进 root 的 `pendingLanes`，然后调用 `ensureRootIsScheduled` 决定「要不要开一个新任务」。

```js
function ensureRootIsScheduled(root, currentTime) {
  const existingCallbackNode = root.callbackNode;
  markStarvedLanesAsExpired(root, currentTime);

  const nextLanes = getNextLanes(root, root === workInProgressRoot ? workInProgressRootRenderLanes : NoLanes);
  if (nextLanes === NoLanes) {
    if (existingCallbackNode !== null) {
      cancelCallback(existingCallbackNode);
    }
    root.callbackNode = null;
    root.callbackPriority = NoLane;
    return;
  }

  const newCallbackPriority = getHighestPriorityLane(nextLanes);

  if (newCallbackPriority === root.callbackPriority) {
    // 优先级没变，复用已有的任务
    return;
  }

  if (existingCallbackNode !== null) {
    cancelCallback(existingCallbackNode);
  }

  if (newCallbackPriority === SyncLane) {
    // 同步工作不经过 Scheduler，直接进微任务
    scheduleMicrotask(processRootScheduleInMicrotask);
    root.callbackNode = null;
    root.callbackPriority = SyncLane;
  } else {
    const schedulerPriorityLevel = lanesToEventPriority(nextLanes);
    const newCallbackNode = scheduleCallback(
      schedulerPriorityLevel,
      performConcurrentWorkOnRoot.bind(null, root)
    );
    root.callbackNode = newCallbackNode;
    root.callbackPriority = newCallbackPriority;
  }
}
```

这段里有三个设计要点。

第一个是「优先级没变就复用」。`root.callbackPriority` 记着上次排队的优先级，如果这次算出来的最高位与它相同，说明已有任务的执行条件覆盖了新工作，不需要重建任务。这个判断避免了高频更新时反复取消重建的回调抖动。

第二个是同步 lane 的特殊路径。`SyncLane` 不进 Scheduler，直接 `scheduleMicrotask`。原因是同步更新要求「调用栈结束后立刻执行」，交给 Scheduler 会多一次宏任务延迟，微任务更贴近语义。这也是 React 18 里 `setState` 在事件处理里表现为「同一批、微任务后统一渲染」的原因。

第三个是 `lanesToEventPriority` 的映射。React 的 lane 有 31 位，Scheduler 只有五档优先级（`Immediate`、`UserBlocking`、`Normal`、`Low`、`Idle`），需要做一次收敛。收敛的结果只影响「什么时候给时间片」，不影响「哪些更新一起做」，后者由 lane 决定。

```mermaid
flowchart TB
    A["setState / dispatch"] --> B["requestUpdateLane"]
    B --> C{"事件类型"}
    C -->|"click / input"| D["SyncLane"]
    C -->|"mousemove / scroll"| E["InputContinuousLane"]
    C -->|"请求 / 定时器"| F["DefaultLane"]
    C -->|"startTransition"| G["TransitionLane 池"]
    D --> H["pendingLanes 按位或"]
    E --> H
    F --> H
    G --> H
    H --> I["ensureRootIsScheduled"]
    I --> J{"最高位是 SyncLane?"}
    J -->|"是"| K["scheduleMicrotask 微任务"]
    J -->|"否"| L["scheduleCallback 交给 Scheduler"]
    L --> M["小根堆按过期时间排序"]
    M --> N["workLoopConcurrent 时间切片"]
    K --> O["renderRootSync 一口气跑完"]
```

## 时间切片怎么切

Scheduler 维护两个堆：`taskQueue` 存已到期可执行的任务，按 `expirationTime` 排序；`timerQueue` 存还没到执行时间的延迟任务，按 `startTime` 排序，到期转入 `taskQueue` 时才改用 `expirationTime`。取最小值用堆的 `peek`，O(1)；进出堆是 O(log n)。

```js
// 简化后的主循环
function workLoop(hasTimeRemaining, currentTime) {
  let currentTask = taskQueue.peek();

  while (currentTask !== null) {
    if (currentTask.expirationTime > currentTime && (!hasTimeRemaining || shouldYieldToHost())) {
      // 时间片用完，任务还没过期，等下一次
      break;
    }
    const callback = currentTask.callback;
    const continuationCallback = callback(currentTask.expirationTime <= currentTime);
    currentTask = taskQueue.peek();
    if (typeof continuationCallback === 'function') {
      currentTask.callback = continuationCallback;
      return true;
    }
  }
  return taskQueue.peek() !== null;
}
```

切片的粒度由 `frameYieldMs` 决定，默认 5 毫秒。

```js
const frameYieldMs = 5;
let startTime = -1;
let deadline = 0;

function shouldYieldToHost() {
  const timeElapsed = getCurrentTime() - startTime;
  if (timeElapsed < frameYieldMs) {
    return false;
  }
  if (enableIsInputPending) {
    // 有输入等待时提前让出
    if (navigator.scheduling.isInputPending()) {
      return true;
    }
    return timeElapsed >= continuousYieldMs;
  }
  return true;
}
```

5 毫秒这个数字是权衡的结果。一帧 16.7 毫秒，留 5 毫秒给 React 算，剩下的给浏览器做样式、布局、绘制以及处理输入。切得太碎，任务切换本身的开销占比上升；切得太粗，输入会掉帧。

让出主线程需要一个「回到主线程」的机制。`setTimeout` 有最小 4 毫秒的钳制，`requestAnimationFrame` 与绘制绑定，都可能让任务恢复得太晚。Scheduler 用的是 `MessageChannel`，它产生的是一个宏任务，没有额外延迟，也不会被绘制阻塞。

```js
const channel = new MessageChannel();
const port = channel.port2;
channel.port1.onmessage = performWorkUntilDeadline;

function schedulePerformWorkUntilDeadline() {
  port.postMessage(null);
}
```

这就是为什么在 Performance 面板里看 React 的并发工作，会看到一串碎片的 `MessagePort` 任务，每段五毫秒左右。

## 中断与恢复

真正让「可中断」落地的，是 render 阶段的循环条件。

```js
function workLoopConcurrent() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress);
  }
}
```

对比同步版本：

```js
function workLoopSync() {
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
  }
}
```

差别只有 `!shouldYield()`。每次处理完一个 Fiber 节点就检查一次时间，超了就退出循环，函数返回，`workInProgress` 保留在全局变量里，模块级状态全部原地不动。

下次调度进来时，`renderRootConcurrent` 先判断能不能接着上次继续。

```js
function prepareFreshStack(root, lanes) {
  root.finishedWork = null;
  root.finishedLanes = NoLanes;
  // ...
  workInProgressRoot = root;
  workInProgress = createWorkInProgress(root.current, null);
  workInProgressRootRenderLanes = subtreeRenderLanes = lanes;
  workInProgressRootExitStatus = RootInProgress;
}

function renderRootConcurrent(root, lanes) {
  const prevExecutionContext = executionContext;
  executionContext |= RenderContext;

  if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes) {
    // 根或 lanes 变了，上次的进度作废，从头开始
    prepareFreshStack(root, lanes);
  }
  // ... 进入 workLoopConcurrent
}
```

判断条件是两个「是否相同」：根是不是同一个、这次要处理的 lanes 是不是同一批。两者都相同才复用上次的 `workInProgress`。任何一个不同，说明工作内容变了，必须 `prepareFreshStack` 重建。这就是为什么「中断」有时是继续、有时是从头再来。

`lanes` 变化导致重来的情况很常见。渲染到一半来了一个更高优先级的更新，`pendingLanes` 合并后最高位变了，这次渲染的 `renderLanes` 也随之变化，于是上次算出的那部分结果不能用，因为它是基于旧的 lanes 集合算的，可能漏掉了新插入的高优先级更新。

```mermaid
sequenceDiagram
    participant S as Scheduler
    participant W as workLoopConcurrent
    participant R as renderRootConcurrent
    S->>R: performConcurrentWorkOnRoot 到期
    R->>R: 判断 root 与 lanes 是否与上次相同
    alt 相同
        R->>W: 复用 workInProgress 继续
    else 不同
        R->>R: prepareFreshStack 从头开始
    end
    W->>W: 每处理一个节点检查 shouldYield
    W-->>R: 时间到，返回未完成
    R-->>S: 返回 continuation 回调
    S->>R: 下一个时间片继续
```

## 饥饿与过期

位掩码模型有一个副作用：低优先级的位可能永远取不到。用户连续输入时，每隔一帧都往 `pendingLanes` 或上同一位 `InputContinuousLane`，`getNextLanes` 每次都先返回它，`TransitionLane` 上的更新可能几秒钟都不执行。这就是饥饿。

React 的对策是给 lane 加时间戳，超时后标记为过期。

```js
function markStarvedLanesAsExpired(root, currentTime) {
  const pendingLanes = root.pendingLanes;
  const suspendedLanes = root.suspendedLanes;
  const pingedLanes = root.pingedLanes;
  const expirationTimes = root.expirationTimes;

  let lanes = pendingLanes;
  while (lanes > 0) {
    const index = pickArbitraryLaneIndex(lanes);
    const lane = 1 << index;
    const expirationTime = expirationTimes[index];

    if (expirationTime === NoTimestamp) {
      // 没被挂起也没被 ping，可以正常等待
      if ((lane & suspendedLanes) === NoLanes || (lane & pingedLanes) !== NoLanes) {
        expirationTimes[index] = computeExpirationTime(lane, currentTime);
      }
    } else if (expirationTime <= currentTime) {
      // 已过期，转成同步
      root.expiredLanes |= lane;
    }
    lanes &= ~lane;
  }
}
```

`expiredLanes` 里的工作会被当作同步处理，不再参与时间切片，一口气跑完。这是「宁可卡一下也不能永远不更新」的兜底。

不同的 lane 有不同的过期时长，按源码只有三档：`SyncLane`、`InputContinuousLane` 及其水合镜像档是 `currentTime + 250`；`DefaultLane`、`TransitionLanes` 及其水合镜像档都是 `currentTime + 5000`；`RetryLanes`、`SelectiveHydrationLane`、`IdleLane`、`OffscreenLane` 返回 `NoTimestamp`，永不过期。所以「立即过期」只在 `expiredLanes` 转同步的语义下才成立，Sync 本来就是同步、无需过期；窗口最长的是那些永不过期的 lane。这个时长不是调优参数，是语义的一部分。

## 项目难点与解决方案

### 难点一：搜索框输入时列表仍然卡顿，useTransition 看起来没生效

**现状**：输入框用 `useTransition` 包了列表更新，但打字仍然卡，Performance 面板里能看到长任务。

**原因**：`startTransition` 的回调里同时改了输入框的值与列表的过滤条件。输入框的值也变成了 transition lane，于是连字符上屏都要等列表算完。transition 的作用是「把这次更新降级」，它会把回调里所有的 `setState` 都打成 transition lane，不分青红皂白。

**解法**：把输入框的 `setState` 移到 `startTransition` 外面，只把「过滤条件」放进去。或者干脆用 `useDeferredValue` 包住列表依赖的那个值，让 React 自动做「先用旧值渲染、空闲时再算新值」。判断依据是：必须立刻反馈的状态留在同步 lane，可以延后的派生状态才进 transition。

### 难点二：并发渲染下组件渲染了两次，副作用也跑了两次

**现状**：接了埋点之后发现某个页面的曝光事件被上报了两次，代码里只写了一个 `useEffect`。

**原因**：这个组件的更新被中断并重来过。第一次渲染算到一半被更高优先级打断，第二次从头再来。render 阶段的组件函数体执行了两次，如果埋点写在函数体里（而不是 `useEffect` 里），就会上报两次。另一种情况是 `useEffect` 的依赖数组里有每次新建的对象，导致 effect 反复执行。

**解法**：所有副作用都放进 `useEffect` 或事件处理里，函数体保持纯。埋点这类「只应发生一次」的逻辑，用 `useRef` 做幂等标记，或者依赖稳定的 id 做去重。同时检查依赖数组，把对象依赖拆成基本类型字段。这条纪律在并发模式下从「最佳实践」变成了「正确性要求」。

### 难点三：低优先级更新长时间不执行，页面数据一直不刷新

**现状**：一个实时滚动的日志面板，用 `startTransition` 更新内容，用户持续滚动时内容几乎不更新，停止滚动一两秒后才一次性刷新。

**原因**：滚动事件持续产生 `InputContinuousLane` 的更新，`getNextLanes` 每次都优先返回它，transition lane 始终排不上。虽然有过期机制，但日志面板的更新本身很重，过期后转同步执行会造成一次明显卡顿。

**解法**：三选一。其一，降低滚动更新的频率，用节流把滚动处理压到每帧一次，减少插队次数。其二，把日志面板的更新从 transition 改成 `DefaultLane`，让它与滚动同档但不同位，`getNextLanes` 会一起处理。其三，用虚拟列表减少每次更新的节点数，让重活变轻。实践中通常是第三条最有效，因为问题的根源是「一次更新太贵」，而不是「优先级排错了」。

## 面试考点精讲

### 题目1：React 18 为什么用 lane 替代 expirationTime，位运算解决了什么问题？

**【标准答案】**
> 因为一个更新可以同时属于多个优先级，位掩码能表达集合，数字只能表达单个值；同时位运算把合并与判断压到常数时间。

① **表达能力的差异**：`expirationTime` 是一个数字，越小越紧急，一次更新只能有一个。lane 是 31 位的掩码，一位代表一档，`lanes | newLane` 就能表达「这批工作里既有默认优先级也有过渡优先级」。

② **判断成本的差异**：数字模型要问「有没有高优先级更新」，得遍历队列逐个比较；位模型只要 `(lanes & targetLane) !== NoLanes`，一条指令。这个判断在 `beginWork` 的每一层都会执行，成本差异会被放大。

③ **取最高的算法**：`lanes & -lanes` 取出最低非零位，因为优先级越高对应位越低。这个技巧依赖「位越低越紧急」的约定，与直觉相反但让取最高变成一次减法加一次与运算。

④ **代价**：31 位的上限意味着同时存在的优先级档位有限，transition 只能用 16 个位轮转复用；位运算的可读性也差，调试时看到 `0b10000` 要查表才知道是 `DefaultLane`。用可读性换表达力与性能，是这套设计的取舍。

**【机制串联】**
事件派发设置 eventPriority → `requestUpdateLane` 映射成一个位 → `root.pendingLanes |= lane` → `getNextLanes` 用位运算挑出本次要处理的集合 → `getHighestPriorityLane` 决定调度档位。

**【场景延伸】**
- 面试官问为什么不用数组存优先级。答：数组要遍历与去重，位掩码的合并与判断是单条指令，且天然去重。
- 面试官问 31 位够不够用。答：固定档位够用，transition 这类需要多实例的用 16 位池轮转，超出时会复用同一位，表现为被合并处理。
- 面试官问 lane 与 Scheduler 的优先级是什么关系。答：lane 决定「哪些更新一起做」，Scheduler 优先级决定「什么时候给时间片」，前者收敛成后者。

**【追问】**
- 为什么第 32 位不能用。答：JS 位运算按 32 位有符号整数执行，最高位是符号位，参与运算会变负数。
- `getHighestPriorityLane` 为什么不用循环找。答：`lanes & -lanes` 一步到位，循环在热路径上是不可接受的成本。
- 一个 Fiber 的 `lanes` 与 `childLanes` 有什么区别。答：`lanes` 是自己身上待处理的更新，`childLanes` 是子树里的，后者用于 bailout 判断能否跳过。

**【易错】** 以为 lane 的数值越大优先级越高，实际相反，位越低数值越小优先级越高，`SyncLane` 是 `0b1`。

### 题目2：可中断渲染是怎么实现的，中断之后如何恢复？

**【标准答案】**
> 中断靠 render 循环里每个节点检查一次时间预算，恢复靠全局保存的 `workInProgress` 指针，判断根与 lanes 未变才继续。

① **中断点**：`workLoopConcurrent` 的条件是 `workInProgress !== null && !shouldYield()`。每处理完一个 Fiber 就检查一次，`shouldYield` 比较当前时间与本次时间片起点，超过 5 毫秒就返回 true，循环退出。

② **中断时的状态**：所有中间结果都在 workInProgress 树上，current 树与 DOM 完全没动。全局变量 `workInProgress` 指向下一个待处理节点，`workInProgressRootRenderLanes` 记录这次处理的 lanes，`workInProgressRoot` 记录根。

③ **恢复的判断**：下次调度进来先比 `workInProgressRoot !== root` 与 `workInProgressRootRenderLanes !== lanes`。两者都相同说明工作内容没变，直接从 `workInProgress` 继续；任一不同则 `prepareFreshStack` 丢弃进度从头开始。

④ **为什么要重来**：lanes 变了意味着这次渲染要覆盖的更新集合变了，之前算出的子树是基于旧集合的，可能漏掉了新插入的高优先级更新。继续用会导致结果不正确，所以宁可重算。代价是重复计算，靠 `memo` 与 bailout 把浪费限制在变更路径上。

**【机制串联】**
`scheduleCallback` 到期 → `performConcurrentWorkOnRoot` → 判断 root 与 lanes → 复用或 `prepareFreshStack` → `workLoopConcurrent` 逐节点处理 → `shouldYield` 为真则返回 continuation → 下一个时间片继续。

**【场景延伸】**
- 面试官问时间片为什么是 5 毫秒。答：一帧 16.7 毫秒，留出足够时间给样式、布局、绘制与输入响应，切太碎则切换开销占比过高。
- 面试官问为什么用 `MessageChannel` 而不是 `setTimeout`。答：`setTimeout` 有最小 4 毫秒钳制，会让任务恢复变晚，`MessageChannel` 是零延迟宏任务。
- 面试官问同步渲染能不能被打断。答：不能，`workLoopSync` 没有 `shouldYield` 检查，这是 `flushSync` 与离散事件保持即时反馈的代价。

**【追问】**
- 中断后已经执行的组件函数白跑了吗。答：是白跑了，所以函数体必须纯，重复执行不能产生副作用。
- 恢复时为什么不能只比较 root。答：同一个 root 上新来的更新会改变 lanes 集合，只比 root 会误判为可继续。
- 什么情况下会一直重来。答：高优先级更新持续到来，每次 lanes 都变，低优先级任务可能长时间得不到执行，靠过期机制兜底。

**【易错】** 以为中断是从中间某个节点回滚，实际是「保留进度但可能整体作废」，能否继续取决于 lanes 是否一致。

### 题目3：低优先级更新会不会永远不执行，React 怎么防止饥饿？

**【标准答案】**
> 会，持续的高优先级插队会让低位永远排不上，React 用过期时间把久等的 lane 标成过期，转同步执行。

① **饥饿的成因**：`getNextLanes` 每次返回当前最高优先级的那批 lanes。用户连续输入时每隔一帧都往 `pendingLanes` 或上同一位 `InputContinuousLane`，transition lane 虽然一直在 `pendingLanes` 里，但优先级排序永远排在后面。

② **过期机制**：`markStarvedLanesAsExpired` 遍历 `pendingLanes`，给每个 lane 记录一个过期时间，当前时间超过它就把它或进 `root.expiredLanes`。过期的 lane 不再参与优先级比较，直接当同步处理。

③ **不同 lane 的窗口**：`SyncLane` 与连续输入档是 250 毫秒，`DefaultLane` 与 `TransitionLanes` 同为 5000 毫秒，`Retry`、`Idle`、`Offscreen` 等永不过期。窗口长度反映「这类工作能容忍多久的延迟」，不是纯粹的性能参数。

④ **代价**：过期后转同步意味着不再切片，一次跑完，可能造成明显卡顿。这是「正确性优先于流畅度」的取舍：宁可卡一下把数据刷新，也不能让界面长时间显示过期内容。

**【机制串联】**
持续高优先级更新 → `getNextLanes` 一直返回高位 → lane 等待时间累积 → `markStarvedLanesAsExpired` 标记过期 → `expiredLanes` 转同步 → 一口气执行完。

**【场景延伸】**
- 面试官问怎么主动避免饥饿。答：减少高优先级更新的频率（节流）、把重活拆小（虚拟列表）、必要时把低优先级提升为默认档。
- 面试官问 `useDeferredValue` 会不会饥饿。答：同样会，它本质是 transition，靠过期兜底，所以不适合承载必须及时更新的数据。
- 面试官问服务端渲染有没有这个问题。答：没有，服务端一次性渲染完，没有并发调度。

**【追问】**
- 过期任务还会被中断吗。答：不会，`renderRootSync` 没有 `shouldYield` 检查，必须跑完。
- 怎么观察饥饿。答：Performance 面板里看长任务与 `MessagePort` 片段的比例，持续只有高优先级片段说明低位被饿。
- `expiredLanes` 与 `pendingLanes` 什么关系。答：`expiredLanes` 是 `pendingLanes` 的子集，标记哪些已经等太久。

**【易错】** 以为 transition 一定能执行，实际在持续高频更新下它可能等几秒，甚至过期后造成一次卡顿。

## API 速览

| 名称 | 所属 | 作用 |
|---|---|---|
| `TotalLanes` | `ReactFiberLane.js` | 可用位数，固定 31 |
| `SyncLane` | 同上 | 最低位，同步不可中断 |
| `InputContinuousLane` | 同上 | 连续输入档 |
| `DefaultLane` | 同上 | 默认档 |
| `TransitionLanes` | 同上 | 16 位池，供 `startTransition` 分配 |
| `mergeLanes` | 同上 | 按位或合并两组 lanes |
| `includesSomeLane` | 同上 | 判断是否有交集 |
| `isSubsetOfLanes` | 同上 | 判断是否为子集 |
| `getHighestPriorityLane` | 同上 | `lanes & -lanes` 取最低非零位 |
| `requestUpdateLane` | `ReactFiberWorkLoop.js` | 按事件类型或 transition 分配 lane |
| `ensureRootIsScheduled` | 同上 | 决定是否新建或复用调度任务 |
| `workLoopConcurrent` | 同上 | 带 `shouldYield` 的渲染循环 |
| `shouldYield` | `Scheduler.js` | 比较时间片预算，默认 5 毫秒 |
| `markStarvedLanesAsExpired` | `ReactFiberLane.js` | 把久等的 lane 标记为过期 |

## Demo 简单示例

下面这段代码实现一个最小的时间切片调度器，能在控制台看到任务被切成多段执行。

```js
const frameYieldMs = 5;
let startTime = -1;

function shouldYield() {
  return performance.now() - startTime >= frameYieldMs;
}

function createLane() {
  return { SyncLane: 0b1, InputLane: 0b100, DefaultLane: 0b10000, TransitionLane: 0b100000 };
}

const Lane = createLane();

function highest(lanes) {
  return lanes & -lanes;
}

// 三个不同优先级的更新堆在同一个 root 上
let pendingLanes = Lane.TransitionLane | Lane.DefaultLane | Lane.InputLane;
console.log('最高优先级位', highest(pendingLanes).toString(2)); // 100
console.log('是否含过渡', (pendingLanes & Lane.TransitionLane) !== 0); // true

// 模拟 200 个节点的渲染，每个节点耗时约 1ms
const nodes = Array.from({ length: 200 }, (_, i) => i);
let cursor = 0;
let slices = 0;

function workLoop() {
  startTime = performance.now();
  slices += 1;
  while (cursor < nodes.length && !shouldYield()) {
    // 模拟单个节点的协调成本
    const end = performance.now() + 1;
    while (performance.now() < end) {}
    cursor += 1;
  }
  if (cursor < nodes.length) {
    console.log(`第 ${slices} 片结束，已处理 ${cursor} 个节点，让出主线程`);
    setTimeout(workLoop, 0);
  } else {
    console.log(`全部完成，共 ${slices} 片`);
  }
}

workLoop();
```

跑起来会看到 200 个节点被切成约四十片，每片五毫秒左右。把 `frameYieldMs` 改成 20，片数降到十片左右，但每片占用主线程更久，输入响应变差。这个对比能直观感受到「切片粒度」的取舍。

把 `while (!shouldYield())` 去掉，就是同步渲染的行为：一次跑完，中间不给浏览器任何机会。这就是 `SyncLane` 与并发 lane 在实现上的唯一差别。

## 参考文档

- [React 源码：ReactFiberLane.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberLane.js)
- [React 源码：ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberWorkLoop.js)
- [React 源码：Scheduler.js](https://github.com/facebook/react/blob/main/packages/scheduler/src/forks/Scheduler.js)
- [React 官方文档：startTransition](https://react.dev/reference/react/startTransition)
- [React 官方文档：useDeferredValue](https://react.dev/reference/react/useDeferredValue)
- [React 官方博客：并发模式下的优先级](https://react.dev/blog/2022/03/29/react-v18)
- [MDN：位运算符](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Operators/Bitwise_OPERATORS)

## 总结

lane 是一张 31 位的位图，每一位代表一档优先级，位越低越紧急。它替掉了过期时间模型，解决的是一次数渲染可以同时覆盖多档优先级的问题，全部操作落到三个位运算上：或合并、与判断、取反加与取最高。

优先级由触发源决定。`click` 与 `input` 走同步，`mousemove` 与 `scroll` 走连续输入，请求回调走默认，`startTransition` 从 16 位的池子里领一个位。`ensureRootIsScheduled` 比较新旧优先级，相同则复用任务，同步 lane 走微任务，其余交给 Scheduler。

可中断的实现在两行代码里：`while (workInProgress !== null && !shouldYield())`。每处理一个节点检查一次五毫秒预算，超了就退出，进度保留在全局变量里。恢复时比较根与 lanes，一致才继续，不一致就丢弃重来。

代价有两个。重复计算，被打断的那部分白算，靠 `memo` 与 bailout 限制范围。饥饿，低优先级可能长期排队，靠过期机制转同步兜底。理解这两个代价，才能判断什么时候该用 `startTransition`、什么时候该老老实实优化渲染成本。

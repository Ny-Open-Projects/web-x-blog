# 深入前端: React18-Fiber 的双缓存树与两阶段提交

> React 更新界面时同时在内存里维护两棵 Fiber 树。一棵对应屏幕上正在显示的内容，另一棵是这次更新算出来的结果。算的过程中屏幕不动，算完了再一次性换过去。理解这两棵树怎么互相指向、什么时候交换，就能解释三件事：为什么渲染可以被中断、为什么中断后界面不会花、为什么 commit 一旦开始就不能停。

## 纲要

- 为什么需要两棵树
  - 单树的困境：改到一半失败怎么办
  - 双缓存的基本模型
- current 与 workInProgress
  - `root.current` 指向谁
  - `alternate` 双向指针
  - 挂载时 current 为 null
- 复用而不是重建
  - `createWorkInProgress` 做了什么
  - 哪些字段要重置，哪些字段直接继承
  - updateQueue 为什么两棵树共享
- render 阶段：只在内存里算
  - beginWork 向下递
  - completeWork 向上归
  - 可中断的三个前提
- commit 阶段：三段落盘
  - beforeMutation 读快照
  - mutation 写 DOM
  - `root.current` 的交换点
  - layout 跑同步副作用
  - passive 异步补上
- 两棵树的成本
  - 内存翻倍与字段同步
  - 丢弃渲染结果时发生了什么
- 项目难点与解决方案
- 面试考点精讲
- API 速览 / Demo 简单示例 / 参考文档 / 总结

## 为什么需要两棵树

假设只有一棵树。用户点击按钮触发更新，协调过程从根节点开始，逐个对比新旧子节点，算出要插入哪个、删除哪个、移动哪个。这个过程要遍历整棵组件树，树大的时候几百毫秒。

问题是这期间浏览器主线程被占着，用户输入没有响应。React 想做的是「算一会儿，让出来，等浏览器画完再接着算」。但一棵树做不到这件事：算到一半让出去，树上已经有一半节点被改成了新状态，另一半还是旧状态。这时候如果浏览器要渲染，它渲染出来的是一棵半新半旧的树，界面直接错乱。

更糟的是「算到一半决定放弃」。比如算到中途来了一个更高优先级的更新，当前这次应该作废。单棵树没法作废，改动已经落上去了，没法回退。

双缓存的思路来自图形学：维护前后两个缓冲区，一个正在显示，一个正在后台绘制，绘制完成后交换指针。React 借用了这个模型，把「组件树」当成缓冲区。

| 模型 | 正在显示 | 正在计算 | 计算失败时 |
|---|---|---|---|
| 单树 | 与计算对象是同一棵 | 直接改这棵树 | 无法回退，界面处于中间态 |
| 双缓存 | current 树 | workInProgress 树 | 丢弃 workInProgress，current 不受影响 |

所以双缓存带来的不是性能提升，而是「可放弃性」。有了可放弃性，才有可中断；有了可中断，优先级才有意义。

## current 与 workInProgress

Fiber 树的根不是 Fiber 节点本身，而是一个叫 FiberRoot 的对象。它有一个 `current` 字段，指向当前这棵树的根 Fiber。

```js
// 简化后的结构关系
FiberRoot.current -> HostRootFiber（current 树的根）
HostRootFiber.stateNode -> FiberRoot（反向指回）
```

一次更新开始时，React 从 `root.current` 出发，为每个需要处理的节点创建一个工作副本，串成一棵新树，这棵新树叫 workInProgress。两棵树上的对应节点通过 `alternate` 互相指向。

```js
// fiber.alternate 是双向的
currentFiber.alternate === workInProgressFiber
workInProgressFiber.alternate === currentFiber
```

这个双向指针是整个机制的枢纽。它让 React 在任意时刻都能从一棵树的节点找到另一棵树上的对应节点，从而拿到上一次的 props、上一次的 state、上一次的 DOM 引用。

挂载时情况特殊。第一次渲染没有 current 树，`root.current` 是创建 root 时生成的那个空壳 HostRootFiber，`alternate` 为 null。这时所有节点都是新建的，没有可复用的对象，`beginWork` 里走的是 mount 分支，`completeWork` 里创建真实 DOM。

更新时情况反过来。每个节点在 `beginWork` 里先尝试复用：拿 `current.alternate`，如果存在就重置字段接着用，不存在才新建。这就是双缓存下「对象复用」的实现。

```mermaid
flowchart TB
    R["FiberRoot"] -->|"current"| C["current 树根 HostRootFiber"]
    C -->|"child"| C1["App"]
    C1 -->|"child"| C2["List"]
    C2 -->|"child"| C3["Item"]
    R -->|"本次工作的 WIP 根（模块级 workInProgress 变量）"| W["WIP 树根 HostRootFiber"]
    W -->|"child"| W1["App"]
    W1 -->|"child"| W2["List"]
    W2 -->|"child"| W3["Item"]
    C <-.->|"alternate"| W
    C1 <-.->|"alternate"| W1
    C2 <-.->|"alternate"| W2
    C3 <-.->|"alternate"| W3
    C3 -->|"stateNode"| D["真实 DOM 节点"]
    W3 -.->|"复用同一 DOM 引用"| D
```

图里最后一条虚线容易被忽略：两棵树的节点共享同一个 DOM 引用。DOM 只有一份，双缓存的只有 Fiber 对象。这也是为什么 commit 阶段必须同步完成，DOM 一改，屏幕上的内容就变了，没有第二个缓冲区可以遮挡。

## 复用而不是重建

如果每次更新都新建全部 Fiber 对象，一次一百个节点的更新就要分配一百个对象，GC 压力会很明显。React 的做法是优先复用。

`createWorkInProgress` 是复用的入口，逻辑可以概括成三步。

```js
function createWorkInProgress(current, pendingProps) {
  let workInProgress = current.alternate;

  if (workInProgress === null) {
    // 首次更新：新建一个，并建立双向 alternate
    workInProgress = createFiber(current.tag, pendingProps, current.key, current.mode);
    workInProgress.alternate = current;
    current.alternate = workInProgress;
  } else {
    // 复用：重置这次渲染需要重新计算的字段
    workInProgress.pendingProps = pendingProps;
    workInProgress.flags = NoFlags;
    workInProgress.subtreeFlags = NoFlags;
    workInProgress.deletions = null;
  }

  workInProgress.child = current.child;
  workInProgress.memoizedProps = current.memoizedProps;
  workInProgress.memoizedState = current.memoizedState;
  workInProgress.updateQueue = current.updateQueue;
  workInProgress.type = current.type;
  workInProgress.stateNode = current.stateNode;

  return workInProgress;
}
```

这段代码里有两类字段，语义完全不同。

第一类是「这次要重算的」，必须清零。`pendingProps` 换成新的 props，`flags` 与 `subtreeFlags` 归零，因为副作用标记是相对于这一次提交的，上一次的标记不能留。`deletions` 置空，因为删除列表也是每次协调重新收集的。

第二类是「跨渲染保留的」，直接继承。`memoizedProps` 与 `memoizedState` 是上一次提交后的结果，它是这次对比的基准，必须留着。`type` 不会变。`stateNode` 是 DOM 引用或类实例，绝对不能在更新时重建，否则整棵子树的 DOM 都要重新创建。

`updateQueue` 的共享是最容易被忽略的一处。两棵树的同一个节点指向同一个队列对象，意味着在 render 阶段往队列里塞的更新，两棵树都看得见。这看起来违反「双缓存隔离」，实际上是有意为之：更新队列描述的是「用户想要什么」，不是「渲染算出了什么」，它本该是两棵树共享的输入。

```js
// 两棵树共享同一个队列，队列里的 update 链表是输入而不是输出
workInProgress.updateQueue = current.updateQueue;
```

真正隔离的是输出：`memoizedState` 是在 render 阶段算出来写进 workInProgress 的，current 上的 `memoizedState` 保持上一次的值，直到 commit 阶段交换。

## render 阶段：只在内存里算

render 阶段的任务是把 workInProgress 树算完整。它的执行单位是「一个 Fiber 节点」，入口是 `performUnitOfWork`，内部先 `beginWork` 再 `completeWork`。

`beginWork` 负责「向下」。它拿到当前节点，根据 `tag` 分派到对应的处理函数：函数组件走 `updateFunctionComponent`，类组件走 `updateClassComponent`，原生标签走 `updateHostComponent`。处理过程中会执行组件函数体、调用 `render`、计算新的子元素，然后通过 `reconcileChildren` 把子元素变成子 Fiber，返回第一个子节点。

`completeWork` 负责「向上」。它在一个节点的所有子节点都处理完之后执行，做两件事：为原生标签创建或更新 DOM（更新时把属性差异记在 `updateQueue` 上，真正的写操作留到 commit），以及把子树的副作用标记冒泡到父节点。

```mermaid
flowchart TB
    A["beginWork(App)"] --> B["beginWork(Header)"]
    B --> C["completeWork(Header)"]
    C --> D["beginWork(List)"]
    D --> E["beginWork(Item 1)"]
    E --> F["completeWork(Item 1)"]
    F --> G["beginWork(Item 2)"]
    G --> H["completeWork(Item 2)"]
    H --> I["completeWork(List)"]
    I --> J["completeWork(App)"]
    J --> K["commitRoot"]
```

这个遍历顺序是深度优先，先一路向下到叶子，再逐层向上收口。它有两个直接后果：父组件的 `beginWork` 一定在子组件之前，所以 props 是自上而下传的；子组件的 `completeWork` 一定在父组件之前，所以副作用标记可以自下而上冒泡。

可中断就建立在这个结构上。中断发生在两个工作单元之间，也就是一次 `performUnitOfWork` 返回之后、下一次调用之前。此时的状态是：workInProgress 树上已经算完的节点保留，未算的还没创建，current 树完全没动，DOM 完全没动。恢复时从上次的 `workInProgress` 指针继续，不需要回滚任何东西。

三个前提缺一不可。其一，所有改动都发生在 workInProgress 上；其二，DOM 操作全部推迟到 commit；其三，副作用标记只累积不执行。这三条保证了「中断」在语义上等于「暂停」，而不是「撤销」。

## commit 阶段：三段落盘

workInProgress 算完之后，`root.finishedWork` 指向它，进入 `commitRoot`。从这个时刻开始，主线程不再让出，一直走到结束。

commit 内部按 effect 的类型切成三段。

| 阶段 | 主要动作 | 典型 API |
|---|---|---|
| beforeMutation | 读取 DOM 变更前的快照 | `getSnapshotBeforeUpdate` |
| mutation | 插入、更新、删除 DOM 节点 | `commitMutationEffects` |
| layout | 执行同步副作用、挂 ref | `componentDidMount`、`useLayoutEffect` |

beforeMutation 阶段 DOM 还是旧的。这个阶段唯一有价值的场景是「需要在改之前记下某个值」，比如聊天窗口在插入新消息前记录滚动高度，插入后按差值补偿。类组件的 `getSnapshotBeforeUpdate` 就跑在这里。

mutation 阶段真正改 DOM。它遍历 effect 列表，按 `flags` 分派：`Placement` 插入节点，`Update` 更新属性，`Deletion` 移除节点。同一个阶段里还要执行 layout effect 的清除函数，因为清除代表「撤销上一次的副作用」，必须在新的副作用生效之前完成。

mutation 结束之后有一行关键代码。

```js
// commitRootImpl 中的顺序，简化后
commitMutationEffects(root, finishedWork, lanes);
root.current = finishedWork;          // 交换点
commitLayoutEffects(finishedWork, root, lanes);
```

`root.current = finishedWork` 这一行就是双缓存的交换。从这一刻起，新的这棵树成为「当前树」，旧的树降级为下一次更新时的复用来源。这个位置很讲究：放在 mutation 之后，保证 DOM 已经是新的；放在 layout 之前，保证 layout 阶段的 effect 里通过 `root.current` 拿到的是新树。

如果放在 mutation 之前，layout 阶段读到的 `current` 还是旧树，`useLayoutEffect` 里读 state 会拿到旧值；如果放在 layout 之后，layout 阶段的 `setState` 会走到旧树上，触发一次多余的重渲染。所以这一行的位置不是风格问题，是正确性问题。

layout 阶段执行 `useLayoutEffect` 的创建函数、`componentDidMount`、`componentDidUpdate`，以及把 ref 挂到 DOM 上。它在浏览器绘制之前同步跑完，所以在这里改样式不会造成可见的跳动。

passive 阶段不在这个调用栈里。`useEffect` 的回调被放进调度队列，等浏览器绘制完成后由调度器刷新。它可能跨越多次绘制，但一定晚于 layout。

```mermaid
sequenceDiagram
    participant R as render 阶段
    participant C as commit 阶段
    participant B as 浏览器
    R->>R: beginWork 与 completeWork 在 WIP 树上遍历
    R->>C: finishedWork 就绪
    C->>C: beforeMutation 读快照
    C->>C: mutation 写 DOM
    C->>C: root.current = finishedWork
    C->>C: layout 跑 useLayoutEffect 与挂 ref
    C->>B: 交还主线程
    B->>B: 样式计算、布局、绘制
    B->>C: 绘制完成后刷新 passive 队列
    C->>C: useEffect 的清除与创建
```

## 两棵树的成本

双缓存不是免费的。最直接的成本是内存：任意时刻都存在两套 Fiber 对象，节点数翻倍。对一个中大型应用，Fiber 对象数量在几千到几万量级，每个对象几十个字段，峰值内存会多出几兆到几十兆。

第二个成本是字段同步。两棵树必须保持一致的部分（`stateNode`、`updateQueue`、`type`）在创建副本时手动搬运，漏掉一个就会出现「DOM 存在但树上看不到」或者「更新丢失」这类难以定位的问题。

第三个成本是丢弃。一次被高优先级任务打断的渲染，已经算出来的那部分 workInProgress 节点全部作废，下次从根重来。这意味着同一个节点可能被计算多次，CPU 上是有浪费的。React 用 bailout 缓解：如果某个节点的 props 与 state 都没变，`beginWork` 会跳过它的子树，直接复用 `current.child`。这就是 `memo` 与 `PureComponent` 在并发模式下更值钱的原因，它们让 bailout 更容易命中。

| 成本项 | 表现 | 缓解手段 |
|---|---|---|
| 内存翻倍 | 两套 Fiber 对象 | 无法避免，属于设计代价 |
| 字段同步 | 漏搬字段导致状态错乱 | 集中在 `createWorkInProgress` 一处维护 |
| 重复计算 | 中断后从头再算 | `memo`、`useMemo` 让 bailout 命中 |
| 提交不可中断 | 大树 commit 阻塞主线程 | 拆分批次处理、减少同一次提交的 DOM 变更量 |

## 项目难点与解决方案

### 难点一：长列表输入卡顿，打字有明显延迟

**现状**：一个带搜索框的订单列表，输入时每次按键都卡一百毫秒以上，输入框里的字符要顿一下才出现。

**原因**：输入触发状态更新，状态变化导致列表重新渲染。列表有八百行，`beginWork` 要遍历八百个 Fiber 节点。这次更新由离散输入触发，走同步优先级车道，render 与 commit 都不让出主线程，整个渲染在同一帧内完成，主线程被占满，输入事件的响应被推迟。

**解法**：把「输入框的值」与「列表的过滤结果」拆成两个优先级。输入用 `useState` 保持同步更新，保证字符立刻上屏；列表用 `useDeferredValue` 或 `useTransition` 降级，让 React 先渲染高优先级的输入，再在空闲时算列表。同时给列表项加 `memo`，让 `bailout` 命中，八百个节点里只有真正变化的几十个需要重算。改完输入延迟回到一帧以内。

### 难点二：在 useLayoutEffect 里读到的状态是旧值

**现状**：一个自适应高度的面板，在 `useLayoutEffect` 里读 `ref.current` 的尺寸，发现拿到的是上一次渲染的 props 对应的尺寸。

**原因**：这是自己实现了一套「伪双缓存」导致的。团队为了做动画过渡，在组件内部维护了一份 `prevProps`，在 render 阶段同步更新它，然后在 `useLayoutEffect` 里读。render 阶段可能被中断并重来，`prevProps` 被改成了中间态的值，而 DOM 还是旧的，两者对不上。

**解法**：不要在 render 阶段写外部可变状态，这是 render 必须纯的硬约束。需要「上一次的值」时用 `useRef` 在 effect 里更新，或者干脆依赖 React 自己的 `alternate`，通过 `useLayoutEffect` 的清除函数拿上一次的 DOM 快照。改完把 `prevProps` 这套手写缓存删掉，行为立刻稳定。

### 难点三：大表格一次提交卡住两秒，进度条都不动

**现状**：导入数据后一次性渲染两千行表格，页面冻结近两秒，加载动画停在原地。

**原因**：render 阶段虽然可中断，但 commit 阶段是不可中断的。两千行意味着两千次 DOM 插入，全部挤在同一次 mutation 里。这期间浏览器无法绘制，动画自然停住。

**解法**：把一次大提交拆成多次小提交。用分批渲染，首屏先渲染五十行，剩下的用 `requestIdleCallback` 或定时器分片追加，每片之间让浏览器绘制一帧。或者用虚拟列表，只渲染可视区内的几十行，把「两千行 DOM」这个问题从根上消掉。两种方案的选择依据是「用户是否需要滚动查看全部」，需要滚动就用虚拟列表，只需要看到前几十行就分批。

## 面试考点精讲

### 题目1：React 为什么需要两棵 Fiber 树，双缓存解决了什么问题？

**【标准答案】**
> 双缓存让渲染过程可以随时丢弃重来，因为所有中间结果都写在 workInProgress 树上，current 树与真实 DOM 始终是完整的上一版。

① **单树的死结**：如果只有一棵树，协调过程直接改它，改到一半让出主线程，屏幕上就是一版半新半旧的界面。更严重的是无法放弃，高优先级更新到来时，已经改掉的部分没法回退。

② **两棵树的隔离**：更新开始时从 `root.current` 出发创建 workInProgress 副本，所有 `beginWork`、`completeWork` 的写入都发生在这棵新树上。current 树在 render 期间一个字段都不动，DOM 也不动，所以屏幕上永远是完整的一版。

③ **交换的时机**：算完后进入 commit，mutation 阶段把 DOM 改完，紧接着执行 `root.current = finishedWork`。这一行让新树成为当前树，旧树降级为下次复用的来源。交换之后 layout 阶段读到的就是新树。

④ **代价**：内存里常驻两套 Fiber 对象，且两棵树之间要手工同步 `stateNode`、`updateQueue`、`type` 这些必须一致的字段。这个代价换的是可中断与可放弃，没有双缓存，并发渲染在语义上不成立。

**【机制串联】**
`root.current` → 创建 workInProgress 副本 → render 阶段只写新树 → commit mutation 写 DOM → `root.current = finishedWork` 交换 → layout 阶段读新树 → 旧树留待下次复用。

**【场景延伸】**
- 面试官问双缓存是不是为了性能。答：不是，对象复用只是附带收益，核心价值是让渲染可丢弃，性能上反而有重复计算的开销。
- 面试官问 DOM 是不是也有两份。答：没有，DOM 只有一份，`stateNode` 在两棵树之间共享同一个引用，双缓存的只有 Fiber 对象。
- 面试官问首屏渲染有没有两棵树。答：没有，首次挂载时 `alternate` 为 null，只有一棵树在构建，完成后才建立起双树关系。

**【追问】**
- 中断后已经算好的节点会浪费吗。答：会，下次从根重算，但 `memo` 与 props 相等时 `bailout` 会跳过子树，浪费被限制在变更路径上。
- 两棵树之间哪些字段必须共享。答：`stateNode`、`updateQueue`、`type`、`key`，前两个共享的是引用，不能复制出新对象。
- 为什么 `root.current` 不在 render 结束时就交换。答：render 可能被丢弃，提前交换会让 current 指向一棵没提交的树，DOM 与树就不一致了。

**【易错】** 以为双缓存是「新旧 DOM 各一份做对比」，实际上 DOM 只有一份，双缓存的是描述 UI 的 Fiber 对象。

### 题目2：render 阶段和 commit 阶段的分界线在哪，为什么一个能中断一个不能？

**【标准答案】**
> 分界线是 `root.finishedWork` 就绪的那一刻；render 只写内存所以能中断，commit 写真实 DOM 所以必须一次走完。

① **render 的产物**：render 阶段结束时得到一棵完整的 workInProgress 树，其中每个节点带着这次要做的副作用标记（`Placement`、`Update`、`Deletion`），但没有一个 DOM 被修改。所有信息都还在内存里，随时可以丢弃。

② **可中断的条件**：中断点位于两次 `performUnitOfWork` 之间。此时 current 树未变、DOM 未变，恢复时只需要从保存的 workInProgress 指针继续，不需要任何回滚逻辑。这就是「可中断」在实现上如此便宜的原因。

③ **commit 的不可中断**：mutation 阶段一旦开始改 DOM，就没有第二个缓冲区可以遮挡。改了一半被打断，用户看到的就是残缺界面。所以 React 在 commit 期间不让出主线程，也不响应更高优先级的插入。

④ **代价对比**：render 可中断的代价是可能重复计算，同一个节点被算多次；commit 不可中断的代价是长提交会阻塞主线程，两千个 DOM 操作挤在一起时动画会停。前者用 `memo` 缓解，后者只能靠拆分提交或虚拟列表从源头减少节点数。

**【机制串联】**
`performUnitOfWork` 循环 → 可中断点 → `completeUnitOfWork` 收口 → `root.finishedWork` 赋值 → `commitRoot` → beforeMutation → mutation → 交换 current → layout。

**【场景延伸】**
- 面试官问 commit 阶段能不能被 `startTransition` 降级。答：不能，transition 只影响 render 的优先级，已经进入 commit 的更新会完整执行完。
- 面试官问 render 阶段执行了组件函数体，算不算副作用。答：函数体本身必须纯，写 DOM、发请求、改外部变量都属于违规，会在中断重来时执行多次。
- 面试官问 `useLayoutEffect` 属于哪个阶段。答：属于 commit 的 layout 阶段，在 DOM 写完之后、浏览器绘制之前同步执行。

**【追问】**
- StrictMode 下为什么组件函数执行两次。答：开发环境故意双调用以暴露不纯的副作用，生产环境只执行一次。
- render 阶段被丢弃时，已经执行的组件函数白跑了吗。答：是白跑了，但这是保证正确性的必要成本，纯函数重复执行不产生副作用。
- commit 阶段抛错会怎样。答：layout 阶段的 `componentDidMount`/`componentDidUpdate`/`useLayoutEffect` 抛错仍由最近的错误边界接住并渲染 fallback；只有宿主操作（DOM 写）抛错会逃出边界，此时 DOM 可能处于部分更新状态，需要外层兜底。

**【易错】** 在组件函数体里写 `ref.current = xxx` 或发请求，以为「反正只执行一次」，实际上 render 可能被中断重来，这段代码会跑多次。

### 题目3：root.current 这一行为什么必须放在 mutation 之后、layout 之前？

**【标准答案】**
> 放在 mutation 之后是为了让 DOM 已经是新的，放在 layout 之前是为了让 layout 阶段的 effect 与 setState 作用在新树上。

① **mutation 之后**：mutation 阶段负责插入、更新、删除 DOM。如果提前交换 current，layout 阶段读 `root.current` 会拿到尚未写完 DOM 的树，`ref` 指向的节点可能还没插入文档，`getBoundingClientRect` 返回全零。

② **layout 之前**：layout 阶段执行 `useLayoutEffect` 与 `componentDidMount`，这些回调里可能调用 `setState`。如果此时 current 还指向旧树，这次 `setState` 会被记到旧树上，触发一次针对旧树的重渲染，多做一轮无用功，甚至读到过期的 state。

③ **两侧都不行的原因**：放在 commit 最开始，DOM 还没改，layout 读到的尺寸是旧的；放在 commit 最后，layout 里的 `setState` 落在了即将被丢弃的树上，更新丢失。这一行的位置是被两侧语义夹出来的唯一解。

④ **交换的实质**：它不是拷贝，只是把 root 的一个指针换个指向。旧树不会消失，它的 `alternate` 仍然指向新树，下一次更新时 React 会从新树出发，把旧树当作复用来源，两棵树的角色就此对调。

**【机制串联】**
`commitMutationEffects` 写完 DOM → `root.current = finishedWork` → `commitLayoutEffects` 在新树上执行 effect → 浏览器绘制 → passive 队列刷新。

**【场景延伸】**
- 面试官问交换后旧树的 `alternate` 还有用吗。答：有用，下一次更新时它作为复用来源，`createWorkInProgress` 直接从它身上取字段，省掉一次对象分配。
- 面试官问在 layout effect 里能不能拿到上一次的 DOM。答：能，通过清除函数或者 `getSnapshotBeforeUpdate`，此时 DOM 已经是新的，旧值必须提前在 beforeMutation 阶段存下来。
- 面试官问 `flushSync` 会不会插入一次额外的交换。答：会，它强制走完整个 render 与 commit，包括这次指针交换，所以在事件里连续调用会造成多次同步提交。

**【追问】**
- 如果 commit 中途抛错，current 已经换了吗。答：取决于抛错位置，mutation 之前抛则未换，layout 阶段抛则已换，后者会导致树与 DOM 不一致。
- 交换后 `finishedWork` 还指向新树吗。答：不会。进入 commit 时 `root.finishedWork` 已被置 null；交换只改 `root.current`，`commitRootImpl` 的局部变量 `finishedWork` 仍指向新树。
- 双缓存下 `memoizedState` 什么时候更新。答：render 阶段写到 workInProgress 上，交换之后它才成为对外可见的当前 state。

**【易错】** 以为 `root.current` 的交换发生在 render 结束时，实际上它在 commit 的 mutation 与 layout 之间，早了或晚了都会破坏 layout 阶段读到的数据。

## API 速览

| 名称 | 所属 | 作用 |
|---|---|---|
| `FiberRoot.current` | react-reconciler | 指向当前树的根 Fiber |
| `fiber.alternate` | Fiber 对象 | 指向另一棵树上的对应节点，双向 |
| `createWorkInProgress` | `ReactFiber.js` | 复用或新建工作副本，搬运共享字段 |
| `performUnitOfWork` | `ReactFiberWorkLoop.js` | render 阶段的执行单元，一次处理一个节点 |
| `beginWork` | `ReactFiberBeginWork.js` | 向下递，执行组件并生成子 Fiber |
| `completeWork` | `ReactFiberCompleteWork.js` | 向上归，创建或更新 DOM 并冒泡标记 |
| `root.finishedWork` | `FiberRoot` | 指向算完待提交的 workInProgress 树 |
| `commitRoot` | `ReactFiberWorkLoop.js` | commit 阶段入口，串起三段 |
| `commitMutationEffects` | `ReactFiberCommitWork.js` | 执行 DOM 增删改 |
| `commitLayoutEffects` | `ReactFiberCommitWork.js` | 执行 layout 副作用与 ref 挂载 |
| `getSnapshotBeforeUpdate` | 类组件 | 在 DOM 变更前读取快照 |
| `Placement` / `Update` / `Deletion` | `ReactFiberFlags.js` | commit 阶段要执行的 DOM 操作类型 |

## Demo 简单示例

下面这段代码用最小实现演示双缓存的骨架，不依赖 React，可以直接在浏览器控制台跑，观察两棵树的指针变化。

```js
function createFiber(type, props) {
  return {
    type,
    props,
    child: null,
    sibling: null,
    return: null,
    alternate: null,
    stateNode: null,
    flags: 0
  };
}

function createWorkInProgress(current, props) {
  let wip = current.alternate;
  if (wip === null) {
    wip = createFiber(current.type, props);
    wip.alternate = current;
    current.alternate = wip;
  } else {
    wip.props = props;
    wip.flags = 0;
  }
  wip.stateNode = current.stateNode;
  return wip;
}

const root = { current: createFiber('div', { id: 'root' }), wip: null };

function render(newProps) {
  const wip = createWorkInProgress(root.current, newProps);
  root.wip = wip;
  // 这里做协调，写 wip，不碰 current
  console.log('render 期间 current.props 仍是', root.current.props);
}

function commit() {
  // 模拟 mutation 写完 DOM 后交换
  root.current = root.wip;
  root.wip = null;
  console.log('commit 后 current.props 变为', root.current.props);
}

render({ id: 'root', theme: 'dark' });
commit();
render({ id: 'root', theme: 'light' });
commit();
```

跑两次 `render` 与 `commit`，会看到第一次 `createWorkInProgress` 走的是新建分支，第二次走的是复用分支，`alternate` 始终保持互相指向。把 `commit` 注释掉再 `render` 一次，`current.props` 不会变化，这就是「渲染被丢弃时界面不受影响」的最小模型。

真实的 React 里还有一层：`createWorkInProgress` 会搬运 `memoizedProps`、`memoizedState`、`updateQueue`、`child`，这些字段决定了「哪些是上次的结果、哪些要重算」。上面的示例故意省略了，只保留指针关系，方便先看懂模型再看细节。

## 参考文档

- [React 官方文档：Render 与 Commit](https://react.dev/learn/render-and-commit)
- [React 官方文档：协调过程](https://react.dev/learn/preserving-and-resetting-state)
- [React 源码：ReactFiber.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiber.js)
- [React 源码：ReactFiberWorkLoop.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberWorkLoop.js)
- [React 源码：ReactFiberBeginWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberBeginWork.js)
- [React 源码：ReactFiberCommitWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCommitWork.js)
- [React 官方博客：React 18 的并发渲染](https://react.dev/blog/2022/03/29/react-v18)

## 总结

双缓存的核心不是「两棵树更快」，而是「两棵树让渲染可以随时作废」。current 树对应屏幕上的一版，workInProgress 树是这次算出来的结果，两者通过 `alternate` 互相指向，通过 `root.current = finishedWork` 这一行完成角色对调。

render 阶段只在 workInProgress 上写，DOM 一动不动，所以能中断、能丢弃、能从根重来。commit 阶段写真实 DOM，写一半没法遮挡，所以必须一口气走完，分成 beforeMutation、mutation、layout 三段，段与段之间有严格的顺序约束。

理解这套机制的实际收益是三个判断力：知道为什么组件函数必须纯（会被执行多次）、知道为什么长列表要用虚拟化（commit 不可中断）、知道为什么 `useLayoutEffect` 里读到的永远是新值（交换发生在它之前）。

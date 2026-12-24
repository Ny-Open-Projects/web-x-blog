# 深入前端: React18-beginWork 与 completeWork 与副作用标记

> render 阶段是一次深度优先遍历，向下用 beginWork，向上用 completeWork。向下负责「算出这棵树长什么样」，向上负责「这笔账记在谁头上」。React 18 把记账方式从一条 effect 链表改成了 flags 冒泡，这个改动直接决定了 commit 阶段怎么找到需要改的 DOM 节点。

## 纲要

- 一次遍历的两个方向
  - 向下递与向上归各自做什么
  - 为什么必须是深度优先
- beginWork：按 tag 分派与 bailout
  - `switch (workInProgress.tag)` 的分派表
  - 复用路径：`bailoutOnAlreadyFinishedWork`
  - `didReceiveUpdate` 的判定条件
  - `reconcileChildren` 与 `Placement` 标记
- completeWork：建 DOM 与收口
  - 挂载时 `createInstance` 与 `appendAllChildren`
  - 更新时 `prepareUpdate` 与差异载荷
  - `bubbleProperties` 把标记往上冒泡
- 副作用标记的演进
  - React 17 的 effect 链表
  - React 18 的 flags 加 subtreeFlags
  - 两种方案的复杂度对比
- commit 如何用这些标记
  - `Placement` 的插入位置
  - `Update` 读载荷
  - `ChildDeletion` 与 `deletions` 数组
- 标记与优先级的配合
- 项目难点与解决方案
- 面试考点精讲
- API 速览 / Demo 简单示例 / 参考文档 / 总结

## 一次遍历的两个方向

render 阶段的执行单位是「一个 Fiber 节点」，由 `performUnitOfWork` 驱动。它拿到当前节点后做两件事：先 `beginWork`，如果返回了子节点就把指针移过去，没有子节点就 `completeUnitOfWork`。

方向很重要。`beginWork` 只往下走一层，返回的是第一个子节点，不是整棵子树。真正把整棵树走完，靠的是外面的 `while` 循环反复调用 `performUnitOfWork`，每个节点处理完继续下一个。

```js
function workLoopSync() {
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
  }
}

function performUnitOfWork(unitOfWork) {
  const current = unitOfWork.alternate;
  let next = beginWork(current, unitOfWork, renderLanes);

  if (next === null) {
    // 没有子节点，开始向上收口
    completeUnitOfWork(unitOfWork);
  } else {
    workInProgress = next;
  }
}
```

`completeUnitOfWork` 在处理完当前节点后，会先看有没有兄弟节点。有就回到兄弟节点继续 `beginWork`，没有就继续往上 `completeWork`，直到回到根。

```mermaid
flowchart TB
    A["beginWork(App) 返回 Header"] --> B["beginWork(Header) 返回 null"]
    B --> C["completeWork(Header)"]
    C --> D{"有 sibling?"}
    D -->|"有"| E["beginWork(List)"]
    E --> F["beginWork(Item1) 返回 null"]
    F --> G["completeWork(Item1)"]
    G --> H{"有 sibling?"}
    H -->|"有"| I["beginWork(Item2)"]
    H -->|"无"| J["completeWork(List) 并继续向上"]
    I --> K["completeWork(Item2)"]
    K --> J
    J --> L["completeWork(App)"]
    L --> M["finishedWork 就绪"]
```

这个顺序有一个直接好处：任何节点执行 `beginWork` 时，它的父节点一定已经处理完，所以 `pendingProps` 已经算好；任何节点执行 `completeWork` 时，它的所有子节点都已经收口，所以子树的状态与标记都已就绪。副作用标记的冒泡正是依赖这个前提。

## beginWork：按 tag 分派与 bailout

`beginWork` 是一个大 `switch`，按 `workInProgress.tag` 决定走哪个分支。

| tag | 处理函数 | 主要动作 |
|---|---|---|
| `FunctionComponent` | `updateFunctionComponent` | 执行组件函数，处理 Hooks |
| `ClassComponent` | `updateClassComponent` | 实例化或调用 `render` |
| `HostComponent` | `updateHostComponent` | 处理 `div`、`span` 这类原生标签 |
| `HostText` | `updateHostText` | 文本节点，几乎无逻辑 |
| `Fragment` | `updateFragment` | 透传子节点 |
| `SuspenseComponent` | `updateSuspenseComponent` | 判断是否处于挂起态 |
| `OffscreenComponent` | `updateOffscreenComponent` | 控制隐藏子树的渲染 |

所有分支做完自己的事之后都汇到同一个出口：`reconcileChildren`。它把组件返回的 React Element 转成 Fiber 子节点，挂到 `workInProgress.child` 上。

```js
function reconcileChildren(current, workInProgress, nextChildren, renderLanes) {
  if (current === null) {
    // 首次挂载：新建子 Fiber，不打 Placement
    workInProgress.child = mountChildFibers(workInProgress, null, nextChildren, renderLanes);
  } else {
    // 更新：走 diff，需要移动或新增的打 Placement
    workInProgress.child = reconcileChildFibers(workInProgress, current.child, nextChildren, renderLanes);
  }
}
```

这里有个容易被忽略的细节：挂载时用 `mountChildFibers`，它内部把 `shouldTrackSideEffects` 设为 `false`，所以新建的子节点不打 `Placement`。原因是首次挂载时整棵子树都要插入，父节点打一个 `Placement` 就够，子节点再逐个打会导致 commit 阶段重复插入。更新时用 `reconcileChildFibers`，`shouldTrackSideEffects` 为 `true`，只有真正需要移动或新增的节点才打标记。

`beginWork` 开头有一段提前返回的逻辑，这是性能的关键。

```js
function beginWork(current, workInProgress, renderLanes) {
  if (current !== null) {
    const oldProps = current.memoizedProps;
    const newProps = workInProgress.pendingProps;

    if (oldProps !== newProps || hasLegacyContextChanged()) {
      didReceiveUpdate = true;
    } else if (!includesSomeLane(renderLanes, workInProgress.lanes)) {
      // props 没变，且这个节点没有本次要处理的更新
      didReceiveUpdate = false;
      return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
    }
  }
  // ... 按 tag 分派
}
```

`bailoutOnAlreadyFinishedWork` 做两件事：如果子树的 `childLanes` 与本次渲染的 lanes 没有交集，直接返回 null，整个子树被跳过；如果有交集，克隆子节点后返回，让遍历继续往下但跳过当前节点自身的处理。

这就是 `memo` 有效的原因。被 `memo` 包裹的组件在 props 浅比较相等时，`pendingProps` 会直接复用 `memoizedProps` 的引用，`oldProps === newProps` 成立，于是走 bailout。反过来，如果父组件每次渲染都传一个新对象字面量，引用不等，bailout 失效，`memo` 白加。

## completeWork：建 DOM 与收口

`completeWork` 也按 tag 分派，但逻辑比 `beginWork` 集中得多，核心是原生标签这一支。

```js
case HostComponent: {
  popHostContext(workInProgress);
  const type = workInProgress.type;
  if (current !== null && workInProgress.stateNode != null) {
    // 更新路径：算差异，不写 DOM
    updateHostComponent(current, workInProgress, type, newProps);
  } else {
    // 挂载路径：创建 DOM 实例
    const instance = createInstance(type, newProps, rootContainerInstance, currentHostContext, workInProgress);
    appendAllChildren(instance, workInProgress, false, false);
    workInProgress.stateNode = instance;
    finalizeInitialChildren(instance, type, newProps);
  }
  bubbleProperties(workInProgress);
  return null;
}
```

挂载路径的三步顺序不能乱。

第一步 `createInstance` 只创建当前这一层的 DOM 元素，不处理子节点，也不写任何属性：它调用 `createElement`，再用 `precacheFiberNode` 与 `updateFiberProps` 把 Fiber 与 props 挂到节点上，供后续查找和更新使用。

第二步 `appendAllChildren` 把已经收口的子节点对应的 DOM 追加进来。这一步能成立，是因为深度优先保证了执行到这里时，所有子节点都已经走完 `completeWork`、`stateNode` 已经有值。

第三步 `finalizeInitialChildren` 先调用 `setInitialProperties` 写入 `className`、`style` 等初始属性，再按节点类型返回布尔值：比如 `input` 返回 `!!props.autoFocus`，`completeWork` 据此补打 `Update` 标记，真正的 `focus()` 在 commit 阶段的 `commitMount` 里执行。此时整棵子树还是游离的，并未插入文档，所以不存在「插入文档之后才能做」的动作。

更新路径完全不同。`updateHostComponent` 调用 `prepareUpdate` 算出新旧 props 的差异，返回一个数组形式的载荷，形如 `[propKey, newValue, propKey2, newValue2]`；如果没有差异返回 null。有差异时调 `markUpdate` 打上 `Update` 标记，把载荷存进 `workInProgress.updateQueue`。

```js
function markUpdate(workInProgress) {
  workInProgress.flags |= Update;
}
```

注意这里只打标记、只存载荷，一个 DOM 属性都没改。这是 render 阶段必须遵守的纪律，真正的写操作全部留给 commit。

## bubbleProperties：把账记到祖先头上

每个节点 `completeWork` 结束前都会调 `bubbleProperties`。

```js
function bubbleProperties(completedWork) {
  let subtreeFlags = NoFlags;
  let newChildLanes = NoLanes;
  let child = completedWork.child;

  while (child !== null) {
    newChildLanes = mergeLanes(newChildLanes, mergeLanes(child.lanes, child.childLanes));
    subtreeFlags |= child.subtreeFlags;
    subtreeFlags |= child.flags;
    child.return = completedWork;
    child = child.sibling;
  }

  completedWork.subtreeFlags |= subtreeFlags;
  completedWork.childLanes = newChildLanes;
}
```

它遍历所有直接子节点，把子节点的 `flags` 与 `subtreeFlags` 或进自己的 `subtreeFlags`，同时合并 lanes。一层一层往上，根节点的 `subtreeFlags` 就汇总了整棵树的所有副作用类型。

这个设计带来两个能力。

第一个是 commit 阶段的快速跳过。遍历时如果某个节点的 `subtreeFlags === NoFlags`，说明它和它的所有后代都没有副作用要做，整棵子树可以直接跳过，不用逐个检查。

第二个是类型级的快速判断。根节点的 `subtreeFlags` 里有没有 `Passive` 位，直接决定这次提交要不要调度 passive effect 的刷新。这个判断是 O(1) 的位运算，不需要遍历。

```js
// commit 结束后，用根节点的标记决定要不要调度 passive
if ((finishedWork.subtreeFlags & PassiveMask) !== NoFlags) {
  scheduleCallback(NormalPriority, flushPassiveEffects);
}
```

## 副作用标记的演进

React 17 及以前用的是另一套方案：effect 链表。

每个有副作用的节点在 `completeWork` 阶段被追加到一条单向链表上，根节点保存 `firstEffect` 与 `lastEffect`，节点之间用 `nextEffect` 连接。commit 阶段直接遍历这条链表，链表有多长就做多少事，与树的规模无关。

这套方案的问题在维护成本。链表要在 `completeWork` 里逐个节点追加，中断重来时链表可能已经挂了一半，必须清理重建。而且位运算的优先级模型引入之后，链表的语义变复杂：一次渲染可能只处理部分 lanes，链表里混着不同优先级的工作，遍历时还要判断当前节点是否属于本次提交。

React 18 换成了 flags 加 subtreeFlags。

| 维度 | effect 链表（17 及以前） | flags 冒泡（18） |
|---|---|---|
| 查找方式 | 从 `firstEffect` 顺着 `nextEffect` 走 | 从根开始深度优先遍历，按 `flags` 判断 |
| 遍历成本 | 与副作用数量成正比 | 与树规模成正比，但可整枝跳过 |
| 中断重来 | 链表需清理重建 | 标记跟着节点走，天然可重来 |
| 优先级 | 链表混装多优先级，需逐个判断 | `subtreeFlags` 与 lanes 分离，判断更直接 |
| 字段 | `firstEffect`、`lastEffect`、`nextEffect` | `flags`、`subtreeFlags` |

新的方案把「找副作用」的成本从「链表长度」换成了「树规模」，看起来是退步，实际上因为可以整枝跳过，实际遍历的节点数远小于树的总节点数。真正被访问的是「变更路径上的节点加上它们的祖先」，一条从根到叶的路径，深度通常不超过二十层。

字段的含义也需要区分清楚。`flags` 描述「这个节点自己要做什么」，`subtreeFlags` 描述「这个节点的后代要做什么」。判断当前节点要不要处理用 `flags`，判断能不能跳过整棵子树用 `subtreeFlags`。

| 标记 | 含义 | 谁打上去 |
|---|---|---|
| `Placement` | 需要插入或移动 | `reconcileChildFibers` |
| `Update` | 属性或文本需要更新 | `markUpdate` |
| `ChildDeletion` | 有子节点要删除 | `deleteChild` |
| `Passive` | 有 `useEffect` 待执行 | `mountEffect` 系列 |
| `Layout` | 有 layout 副作用待执行 | `mountLayoutEffect` 系列 |
| `Ref` | 需要挂载或解绑 ref | `markRef` |
| `Visibility` | Offscreen 可见性变化 | `updateOffscreenComponent` |

## commit 如何用这些标记

commit 阶段从根开始遍历，每个节点按 `flags` 分派。

`Placement` 分支先找到父级的 DOM 容器，再找插入位置。找位置的逻辑是「先用 `getHostParentFiber` 从当前节点往上找到有 DOM 的宿主父级，再用 `getHostSibling` 从当前节点往后找第一个有 DOM 的宿主兄弟；找不到兄弟就 `appendChild` 到父容器末尾」。因为 Fiber 树里可能有 Fragment 这类不产生 DOM 的节点，不能直接取 `parent.stateNode`；也不能从自己的后代里找位置，`Placement` 插入的是整棵宿主子树，后代会随节点一起进文档。

```js
function getHostParentFiber(fiber) {
  let parent = fiber.return;
  while (parent !== null) {
    if (isHostParent(parent)) return parent;
    parent = parent.return;
  }
  return null;
}
```

`Update` 分支读 `updateQueue` 里的载荷，逐对取出属性名与新值，调用 `commitUpdate` 写进 DOM。载荷是扁平数组而不是对象，因为在创建时就避免了对象分配，提交时按索引取也更快。

`ChildDeletion` 分支处理 `deletions` 数组。这个数组挂在父节点上，因为要删除的节点本身不会出现在遍历路径里（它已经不在新树上了），只能由父节点代持。数组里每个元素都要递归卸载，包括执行 `componentWillUnmount`、清除 ref、移除 DOM。

```mermaid
flowchart LR
    A["Item 打 Update"] --> B["List 收口时 bubbleProperties"]
    B --> C["List.subtreeFlags 含 Update"]
    C --> D["App 收口时再冒泡"]
    D --> E["根.subtreeFlags 含 Update"]
    E --> F["commit 从根遍历"]
    F --> G{"subtreeFlags === NoFlags?"}
    G -->|"是"| H["整枝跳过"]
    G -->|"否"| I{"self.flags 含 Update?"}
    I -->|"是"| J["读 updateQueue 载荷写 DOM"]
    I -->|"否"| K["继续遍历子节点"]
```

## 标记与优先级的配合

标记只回答「做什么」，优先级回答「这次做不做」。两者是正交的。

一个节点可能在这次渲染里被标记了 `Update`，但它对应的更新属于一个更低的 lane，而本次只处理高优先级的 lanes。这时候 `beginWork` 的 bailout 判断会起作用：`includesSomeLane(renderLanes, workInProgress.lanes)` 为假，节点被跳过，它身上残留的 `Update` 标记会在下一次真正处理它的渲染里重新打上。

这也解释了为什么 `flags` 在复用时要清零。`createWorkInProgress` 里 `workInProgress.flags = NoFlags`，因为标记是「本次渲染的结论」，不是持久状态，上一次的结论不能带到下一次。

`deletions` 数组同样要置空。它是每次协调重新收集的，复用旧数组会导致已经删除的节点被重复卸载。

```js
workInProgress.flags = NoFlags;
workInProgress.subtreeFlags = NoFlags;
workInProgress.deletions = null;
```

这三行看似简单，漏掉任何一行都会出现难以复现的问题：`flags` 不清零会导致重复插入 DOM，`subtreeFlags` 不清零会导致 commit 白跑一遍（虽然不会出错，但性能损失），`deletions` 不清空会导致节点被卸载两次，第二次访问已经置空的 `stateNode` 时抛错。

## 项目难点与解决方案

### 难点一：memo 加了但完全没有效果

**现状**：给一个列表项组件包了 `memo`，用 React DevTools 的 highlight 功能看，父组件重渲染时列表项仍然全部闪一下。

**原因**：父组件传的 props 里有每次新建的对象或函数，例如 `style={{ margin: 8 }}` 或 `onClick={() => handle(id)}`。`memo` 做的是浅比较，引用不等就判定为变化，于是 `beginWork` 里 `oldProps !== newProps` 成立，`didReceiveUpdate` 为 `true`，`bailoutOnAlreadyFinishedWork` 根本不会执行。

**解法**：把不随渲染变化的对象提到组件外或用 `useMemo` 缓存，回调用 `useCallback` 包一层并把依赖写全。更彻底的做法是改变 props 的结构，只传基本类型，把对象在子组件内部构造。改完用 DevTools 的 render 高亮确认只有真正变化的项在闪。判断标准不是「加没加 memo」，而是「props 引用是否稳定」。

### 难点二：列表重排后 DOM 顺序错乱，出现重复节点

**现状**：一个可拖拽排序的列表，拖动几次之后 DOM 里出现了两个相同的项，另一个项消失了。

**原因**：列表项用了数组索引作为 `key`。重排时索引与元素的对应关系变了，React 按 key 匹配，认为「索引 0 的节点还是原来那个」，于是把它的内容改成新元素的 props，而不是移动 DOM。如果同时有 `Placement` 与 `Update` 混在一起，插入位置就会基于错误的兄弟节点计算，最终表现成重复。

**解法**：`key` 必须用业务上稳定的唯一标识，不能用索引，也不能用随机数。改完再检查一遍 `Placement` 的插入逻辑依赖的 `getHostSibling`，它是在真实 DOM 里找下一个兄弟，如果中间夹着 Fragment 或 Portal，需要跳过。这类问题用 React DevTools 的 Fiber 面板看 `flags` 最快，能直接看到哪个节点被标了 `Placement`。

### 难点三：commit 阶段报错，页面白屏且无法用错误边界捕获

**现状**：某个组件在 `useLayoutEffect` 里访问 `ref.current.offsetWidth`，偶发报 `Cannot read properties of null`，整个页面白屏，错误边界没拦住。

**原因**：这个 `useLayoutEffect` 里的空指针异常落在了没有错误边界覆盖的子树上（或边界自身），React 沿 `fiber.return` 找不到带 `getDerivedStateFromError` / `componentDidCatch` 的边界，只能向上抛到根节点并卸载整棵树。需要澄清的是，React 18 对 commit 阶段的 layout 副作用也包了 `captureCommitPhaseError`，同步抛错在有边界覆盖时能被接住并渲染 fallback；白屏不是「commit 阶段错误一律不可捕获」，而是这里没有边界接住。`ref.current` 为 null 通常是因为条件渲染让节点没有挂载，但 effect 仍然执行了。

**解法**：在 layout effect 里做空值保护，`ref.current` 为 null 时直接返回。同时检查依赖数组，确保节点存在时才执行测量。对确实可能缺失的节点，用 `useCallback` 形式的 ref 在挂载与卸载时分别处理。这类问题的根本预防是在 code review 阶段把「layout effect 里的 DOM 访问」列为必查项。

## 面试考点精讲

### 题目1：beginWork 和 completeWork 分别做什么，为什么遍历要分成两个方向？

**【标准答案】**
> beginWork 向下递，执行组件、算出子节点；completeWork 向上归，创建或更新 DOM、把副作用标记冒泡给祖先。

① **beginWork 的职责**：按 `tag` 分派到 `updateFunctionComponent`、`updateClassComponent`、`updateHostComponent` 等分支，执行组件逻辑得到新的子元素，再通过 `reconcileChildren` 转成子 Fiber。它只处理当前这一层，返回第一个子节点，不负责整棵子树。

② **completeWork 的职责**：在子节点全部收口之后执行。挂载时 `createInstance` 建 DOM、`appendAllChildren` 把子 DOM 接上、`finalizeInitialChildren` 调 `setInitialProperties` 写初始属性并按 `autoFocus` 返回布尔让 `completeWork` 打标记；更新时 `prepareUpdate` 算差异、`markUpdate` 打标记。最后 `bubbleProperties` 把子树的标记汇总到自己身上。

③ **为什么分两个方向**：向下时需要父组件先执行，props 才能算出来传给子组件；向上时需要子节点先完成，父节点才能把子 DOM 组装进来、才能汇总子树的标记。一个方向满足不了这两个约束，所以必须是「先一路向下，再逐层向上」的深度优先。

④ **代价**：每个节点被访问两次，一次 `beginWork` 一次 `completeWork`。这个开销换来的是严格的自上而下数据流与自下而上的标记汇总，两者都不能省。

**【机制串联】**
`performUnitOfWork` → `beginWork` 返回子节点 → 指针下移 → 叶子节点 `completeWork` → 有兄弟则回兄弟，无兄弟则向上 → `bubbleProperties` 逐层汇总 → 根节点 `finishedWork` 就绪。

**【场景延伸】**
- 面试官问为什么 `appendAllChildren` 能直接用子节点的 `stateNode`。答：深度优先保证执行到这里时所有子节点都已完成 `completeWork`，DOM 已经创建好了。
- 面试官问 Fragment 在 `completeWork` 里做什么。答：几乎不做事，它不产生 DOM，只透传子节点并冒泡标记。
- 面试官问文本节点的 `completeWork` 有什么特殊。答：挂载时创建文本节点，更新时比较字符串差异，变了就打 `Update`，没有属性差异的计算。

**【追问】**
- `beginWork` 返回 null 意味着什么。答：当前节点没有子节点，可以开始 `completeWork` 向上收口。
- 一个节点会被 `beginWork` 访问几次。答：正常一次，被高优先级打断重来时可能多次，这也是组件函数必须纯的原因。
- `completeWork` 里能拿到最新的 state 吗。答：能，`memoizedState` 在 `beginWork` 阶段就已写入当前 workInProgress 节点。

**【易错】** 以为 `completeWork` 是「整棵子树处理完」才调用，实际上每个节点收口时都会调一次，父节点是在所有子节点都收口之后才轮到自己。

### 题目2：React 18 为什么去掉 effect 链表，改用 flags 冒泡？

**【标准答案】**
> 链表在可中断渲染下维护成本太高且与 lanes 模型冲突，flags 跟着节点走，天然支持中断重来与整枝跳过。

① **链表的维护成本**：effect 链表在 `completeWork` 里逐个追加，节点之间用 `nextEffect` 连接，根保存 `firstEffect` 与 `lastEffect`。一旦渲染被打断丢弃，这条挂了一半的链表必须清理，否则下一次渲染会带着脏节点。

② **与 lanes 的冲突**：一次渲染可能只处理部分优先级的更新，链表里混着不同 lanes 的节点，commit 遍历时还得逐个判断「这个节点属于本次提交吗」，判断成本随链表长度增长。

③ **flags 的优势**：标记写在节点自己身上，`flags` 表示自己要做的事，`subtreeFlags` 表示后代要做的事。中断重来时标记跟着 workInProgress 一起丢弃，不需要额外清理。commit 遍历时如果 `subtreeFlags === NoFlags`，整棵子树直接跳过。

④ **代价**：遍历成本从「副作用数量」变成「树规模」，但因为有整枝跳过，实际访问的是变更路径加祖先，深度通常在二十层以内。用这一点成本换掉链表维护与优先级判断，是净收益。

**【机制串联】**
`completeWork` → `markUpdate` 或 `mountEffect` 写 `flags` → `bubbleProperties` 把子节点标记或进 `subtreeFlags` → 根节点汇总 → commit 从根遍历，按 `subtreeFlags` 决定是否跳过、按 `flags` 决定做什么。

**【场景延伸】**
- 面试官问没有副作用的树 commit 会遍历多少节点。答：从根到第一个 `subtreeFlags` 为空的节点就停，通常只访问根和少数几层。
- 面试官问 `flags` 和 `subtreeFlags` 能不能合并成一个。答：不能，合并后就无法区分「自己要做」与「后代要做」，判断当前节点是否需要处理时会误判。
- 面试官问为什么 `deletions` 挂在父节点上。答：被删的节点已经不在新树上，遍历路径不会经过它，只能由父节点代持这个数组。

**【追问】**
- `subtreeFlags` 会在什么时候被清零。答：节点被复用时在 `createWorkInProgress` 里清零，因为它是本次渲染的结论，不能继承上一次。
- commit 阶段能修改 `flags` 吗。答：不应该，标记是 render 阶段的产物，commit 只读；修改会导致同一节点在后续遍历中被重复处理。
- 如果某个节点既 `Placement` 又 `Update` 呢。答：两个位同时存在，commit 按顺序处理，先插入再更新属性，顺序由分派逻辑保证。

**【易错】** 以为去掉链表是为了省内存，实际主要动机是可中断渲染下的正确性与 lanes 模型的契合度，遍历成本反而是增加的那一侧。

### 题目3：commit 阶段是怎么根据 flags 找到要改的 DOM 节点的？

**【标准答案】**
> 从根做一次深度优先遍历，用 `subtreeFlags` 判断整枝跳过，用 `flags` 判断当前节点做什么，`Placement` 找父容器与兄弟节点插，`Update` 读载荷改属性。

① **遍历与跳过**：从 `root.current` 的 workInProgress 开始，先看 `subtreeFlags`，为 `NoFlags` 就整枝返回；不为空则继续，先递归子节点再处理自己，保证插入时子节点已经就位。

② **Placement 的定位**：先 `getHostParentFiber` 向上找第一个产生 DOM 的祖先，跳过 Fragment 这类无 DOM 节点；再 `getHostSibling` 找插入位置，从当前节点往后找第一个有 DOM 的兄弟，找不到就追加到父容器末尾。

③ **Update 的载荷**：`prepareUpdate` 在 render 阶段算出的扁平数组存在 `updateQueue` 里，形如 `[key, value, key, value]`。commit 时成对取出，调用 `commitUpdate` 写进 DOM，避免在提交阶段再做一次 props 对比。

④ **删除的处理**：`ChildDeletion` 标记在父节点上，配一个 `deletions` 数组。commit 时逐个递归卸载，执行类组件的 `componentWillUnmount`、清除 ref、移除 DOM，顺序是先子后父。

**【机制串联】**
根节点 → 读 `subtreeFlags` 判断是否跳过 → 递归子节点 → 读 `flags` 分派 → `Placement` 找容器与兄弟插入 → `Update` 读载荷写属性 → `ChildDeletion` 遍历 `deletions` 卸载。

**【场景延伸】**
- 面试官问为什么插入要找 `getHostSibling` 而不是直接用 `child`。答：`child` 是 Fiber 关系的下一个，可能不产生 DOM，插入位置必须基于真实 DOM 节点，所以要跳过无 DOM 节点往前找。
- 面试官问一次提交里同一个节点会被处理两次吗。答：不会，`flags` 的每个位只对应一种操作，分派后即消费，重复处理说明标记没清零。
- 面试官问删除时为什么要先子后父。答：子节点卸载可能依赖父节点还存在，比如清除事件监听需要访问父容器，顺序反了会拿到 null。

**【追问】**
- `Placement` 在挂载时会不会给每个节点都打。答：不会，挂载时 `mountChildFibers` 的 `shouldTrackSideEffects` 为 false，只有根一级打，子节点靠父节点的插入带进去。
- 文本更新走哪个标记。答：也是 `Update`，载荷是新的文本内容，`commitTextUpdate` 直接改 `nodeValue`。
- commit 阶段能读到 `subtreeFlags` 为空的子树吗。答：能但没必要，遍历会在判断处直接返回，不进入子树。

**【易错】** 认为 commit 是「遍历 effect 链表逐个执行」，那是 React 17 的模型；18 之后是从根遍历整棵树，靠标记跳过无关部分。

## API 速览

| 名称 | 所属 | 作用 |
|---|---|---|
| `performUnitOfWork` | `ReactFiberWorkLoop.js` | render 阶段执行单元，串起 begin 与 complete |
| `beginWork` | `ReactFiberBeginWork.js` | 按 tag 分派，返回子 Fiber |
| `reconcileChildren` | `ReactFiberBeginWork.js` | 把子元素转成子 Fiber |
| `mountChildFibers` | `ReactChildFiber.js` | 挂载路径，不追踪副作用 |
| `reconcileChildFibers` | `ReactChildFiber.js` | 更新路径，追踪副作用 |
| `bailoutOnAlreadyFinishedWork` | `ReactFiberBeginWork.js` | props 与 state 未变时跳过子树 |
| `completeWork` | `ReactFiberCompleteWork.js` | 建 DOM 或算差异，冒泡标记 |
| `createInstance` | `react-dom` host config（被 `ReactFiberCompleteWork` 调用） | 创建 DOM 元素 |
| `appendAllChildren` | `ReactFiberCompleteWork.js` | 把子 DOM 追加进父节点 |
| `prepareUpdate` | `react-dom` host config（被 `ReactFiberCompleteWork` 调用） | 算新旧 props 差异，返回载荷 |
| `markUpdate` | `ReactFiberCompleteWork.js` | 打 `Update` 标记 |
| `bubbleProperties` | `ReactFiberCompleteWork.js` | 汇总子树的 flags 与 lanes |
| `flags` / `subtreeFlags` | Fiber 对象 | 自身副作用与后代副作用 |
| `commitMutationEffects` | `ReactFiberCommitWork.js` | 按标记执行 DOM 操作 |

## Demo 简单示例

下面这段代码实现一个极简的协调与标记冒泡，能直观看到 `flags` 是怎么一层层汇总到根的。

```js
const NoFlags = 0b0000;
const Placement = 0b0001;
const Update = 0b0010;

function fiber(type, props) {
  return { type, props, child: null, sibling: null, return: null, flags: NoFlags, subtreeFlags: NoFlags, stateNode: null };
}

function bubble(node) {
  let child = node.child;
  let sub = NoFlags;
  while (child) {
    sub |= child.subtreeFlags;
    sub |= child.flags;
    child = child.sibling;
  }
  node.subtreeFlags |= sub;
}

// 构造 App > List > Item1, Item2
const app = fiber('App', {});
const list = fiber('List', {});
const i1 = fiber('Item', { text: 'a' });
const i2 = fiber('Item', { text: 'b' });

app.child = list;
list.return = app;
list.child = i1;
i1.return = list;
i1.sibling = i2;
i2.return = list;

// Item2 的属性要更新
i2.flags |= Update;

// 自下而上收口
bubble(i1);
bubble(i2);
bubble(list);
bubble(app);

console.log('Item2.flags', i2.flags.toString(2));       // 10
console.log('List.subtreeFlags', list.subtreeFlags.toString(2)); // 10
console.log('App.subtreeFlags', app.subtreeFlags.toString(2));   // 10
console.log('App.flags', app.flags.toString(2));         // 0
```

输出说明三件事：`Item2` 自己带 `Update`，`List` 与 `App` 的 `flags` 都是零但 `subtreeFlags` 含 `Update`，所以 commit 从根进来时能看到「下面有事要做」，但不会误以为根自己要更新。这就是 `flags` 与 `subtreeFlags` 分工的实际效果。

把 `i2.flags |= Update` 换成 `i1.flags |= Placement`，再跑一次，会看到同样的冒泡过程，只是位不同。真实 React 里这套逻辑还额外合并 lanes、处理 `deletions` 数组，但主干就是这个 `while` 循环加按位或。

## 参考文档

- [React 源码：ReactFiberBeginWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberBeginWork.js)
- [React 源码：ReactFiberCompleteWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCompleteWork.js)
- [React 源码：ReactChildFiber.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactChildFiber.js)
- [React 源码：ReactFiberFlags.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberFlags.js)
- [React 源码：ReactFiberCommitWork.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberCommitWork.js)
- [React 官方文档：协调](https://react.dev/learn/render-and-commit)
- [React 官方文档：memo](https://react.dev/reference/react/memo)

## 总结

render 阶段是深度优先的两趟：向下 `beginWork` 执行组件、算子节点，向上 `completeWork` 建 DOM、算差异、汇总标记。这个顺序保证 props 自上而下、标记自下而上。

`beginWork` 的性能关键是 bailout。`oldProps === newProps` 且没有待处理的 lanes 时整棵子树跳过，这是 `memo`、`PureComponent`、`useMemo` 起作用的地方。判断依据是引用相等，所以传新对象字面量会让它失效。

`completeWork` 的性能关键是「只算不写」。挂载时建 DOM 但不插入，更新时算差异但不赋值，全部留到 commit。这个纪律是可中断渲染能成立的前提。

副作用记录方式从 effect 链表换成了 flags 加 subtreeFlags。链表的中断维护成本与 lanes 模型不兼容，而标记跟着节点走，天然可丢弃。commit 从根遍历，`subtreeFlags` 决定跳不跳，`flags` 决定做什么。

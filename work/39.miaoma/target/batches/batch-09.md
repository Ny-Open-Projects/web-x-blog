# Batch 09 第一遍检查报告
> 审核范围：04-React18架构，5 篇
> 铁律：work/source/ 只读，未修改任何原文

## 汇总

| 文件 | 硬错 | 存疑 | 严谨性 | 结论 |
|---|---|---|---|---|
| 深入前端-React18-Zustand的选择器订阅与重渲染粒度.md | 0 | 0 | 3 | 技术结论站得住；需标 zustand 版本（v4 第二参数 vs v5 快照语义），另有 1 处课堂残留 |
| 深入前端-React18-beginWork与completeWork与副作用标记.md | 3 | 0 | 1 | 需修：挂载三步职责错配、Placement 定位与自身 L388 相反、错误边界结论错误 |
| 深入前端-React18-forwardRef与useImperativeHandle.md | 0 | 0 | 3 | 技术结论正确；课堂残留 4 处 + 告警文案、`RefObject/MutableRefObject` 两处不准确 |
| 深入前端-React18-lane优先级模型与可中断渲染.md | 4 | 1 | 3 | 需修：lane 位号表整体左移一位、过期窗口数字、Scheduler 两堆排序键、`getLowestPriorityLane` 边界 |
| 深入前端-React18-monorepo的workspace协议与turbo任务图.md | 1 | 1 | 4 | 需修：`link:` 说成硬链接（与全文软链接口径相反）；「四处硬伤」第四条自认是正确示范 |

复现环境：Node v22.23.4；脚本 `/tmp/t1.js`（lane 边界 + 第 2 篇位冒泡 Demo + 第 4 篇切片 Demo 一并复现）。源码依据均取官方仓库原文：`facebook/react@v18.2.0` 的 `ReactFiberLane.new.js`、`ReactDOMHostConfig.js`、`ReactFiberWorkLoop.new.js`、`packages/scheduler/src/forks/Scheduler.js`；`pmndrs/zustand@main` 的 `src/react.ts`；`yarnpkg.com/protocol/link`。

跨文件共性核查：本批 5 篇均无 `1048560` 魔数、无文末「相关度 xx% / 是否需要继续」评分模板行、无「上一篇/下一篇/本章存量篇」式跨篇引用、均为单 H1 且代码围栏全部闭合（含语言标注，无裸 ```）。「课堂」残留集中在 forwardRef 篇（L59/L97/L150/L226）与 Zustand 篇（L182）；「素材里 / `/tmp`」这类课程环境残留见 monorepo 篇 L177。数字类没有跨篇冲突，冲突都在篇内（lane 位号表 vs 代码块口径、monorepo 的 `link:` 与 `workspace` 软链接口径）。

## 逐篇明细

### 1. 深入前端-React18-Zustand的选择器订阅与重渲染粒度.md

#### [严谨性] v4 的第二参数写法与 v5 的「无限循环」现象不能共存于同一版本
- 位置：L152、L169、L235（相关：L340-L346）
- 原文：> 第一种写法是给 Hook 传第二个参数：`useStore((s) => ({...}), shallow)`（L152）；> 第二参数的形式在新版本里逐渐被弱化（L169）；> 控制台的典型报错是「getSnapshot 的结果应该被缓存以避免无限循环」（L235）
- 问题：这两条分别只在 v4 与 v5 成立。v4 的 `useStore` 走 `useSyncExternalStoreWithSelector`，相等函数在 shim 内生效，选择器返回新对象只是「每次变化多渲染一次」，不会触发该告警；v5 的 `useStore` 直接 `React.useSyncExternalStore`，`getSnapshot = () => selector(api.getState())`，选择器结果就是快照，返回新对象才会循环并报「getSnapshot should be cached」。而 v5 的签名只剩 `(api, selector)`，第二参数已移除——文中「两种写法效果接近」在 v5 下不成立，`shallow` 会被静默忽略、浅比较完全失效。
- 证据/复现：`pmndrs/zustand@main src/react.ts` 原文 `const slice = React.useSyncExternalStore(api.subscribe, React.useCallback(() => selector(api.getState()), [api, selector]), () => selector(api.getInitialState()))`；`const useBoundStore = (selector?: any) => useStore(api, selector)`，无 `equalityFn` 形参。故 L109 的「selector 结果即快照」描述只对 v5 精确，L152 只对 v4 有效。
- 建议：全文标注版本。L152 注明「v4 及以前」并加一句「v5 已移除第二参数，只能用 `useShallow`」；L235/L344 的告警说明标注为 v5 语义。

#### [严谨性] 「可以安全地在条件之外复用」表述不通，容易被读成可以条件调用 Hook
- 位置：L169
- 原文：> `useShallow` 是 Hook，遵循 Hook 规则，可以安全地在条件之外复用
- 问题：「遵循 Hook 规则」与「在条件之外复用」连在一起语义不成立：Hook 不能挂在条件里是规则本身，「条件之外复用」指什么（可在多个选择器上分别用？）没有交代，读者可能反向理解成「条件分支里也能用」。
- 建议：改为「`useShallow` 是 Hook，只能在组件/自定义 Hook 顶层调用；同一个组件里可以对多个不同选择器分别使用」。

#### [严谨性] 课堂用语残留
- 位置：L182
- 原文：> 这就是课堂上演示的效果：同一个 store，不同选择器，互不影响。
- 问题：对外发布文里的授课语残留，且「演示」没有给出可复现条件（Demo 在 L266 之后才出现，此处是前向引用）。
- 建议：改为「把两个组件挂到同一 store、各自打日志即可对照验证：只改 age 时只有 age 组件出日志」，或直接指向本文 Demo 小节。

### 2. 深入前端-React18-beginWork与completeWork与副作用标记.md

#### [硬错] 挂载三步的职责写反：`className`/`style` 不在 `createInstance`，`autoFocus` 的 `focus()` 也不在 `finalizeInitialChildren`
- 位置：L156-L162
- 原文：> 第一步 `createInstance` 只创建当前这一层的 DOM 元素……它设置初始属性，包括 `className`、`style`、事件监听之外的那些静态属性。（L158）> 第三步 `finalizeInitialChildren` 处理那些必须在插入文档之后才能做的事，比如 `autoFocus` 需要在节点进入文档后调用 `focus()`，`<select>` 的 `value` 需要在选项都存在后设置。（L162）
- 问题：`createInstance` 只做 `createElement` + `precacheFiberNode` + `updateFiberProps`，一个属性都不写；`className`/`style` 等初始属性由 `finalizeInitialChildren` 第一行的 `setInitialProperties` 完成。`autoFocus` 真正的 `focus()` 在 commit 的 `commitMount`，`finalizeInitialChildren` 只是按 type 返回 `!!props.autoFocus`，让 `completeWork` 补打 `Update`。另外此阶段整棵子树还是游离的，并未插入文档，「插入文档之后才能做的事」这个前提本身不成立。
- 证据/复现：`facebook/react@v18.2.0 packages/react-dom/src/client/ReactDOMHostConfig.js`：`createInstance` 结尾为 `precacheFiberNode(internalInstanceHandle, domElement); updateFiberProps(domElement, props); return domElement;`；`finalizeInitialChildren` 首行为 `setInitialProperties(domElement, type, props, rootContainerInstance);`，随后 `case 'input': ... return !!props.autoFocus;`。
- 建议：把「设初始属性」整体挪到第三步并点名 `setInitialProperties`；autoFocus 写成「返回布尔 → completeWork 打 `Update` → commitMount 里执行 `focus()`」；删掉「插入文档之后」的限定。

#### [硬错] `Placement` 找插入位置的描述与本篇 L388 相反，且「从自己往下找后代」不成立
- 位置：L248（对照 L388）
- 原文：> 找位置的逻辑是「从当前节点往上找到有 DOM 的祖先，从自己往下找第一个有 DOM 的后代」（L248）；> 再 `getHostSibling` 找插入位置，从当前节点往后找第一个有 DOM 的兄弟（L388）
- 问题：向上找宿主父级（`getHostParentFiber`）之后，定位走的是 `getHostSibling`——从当前节点的**兄弟方向**找宿主节点（必要时下钻兄弟的子树以跳过 Fragment），绝不可能是「自己的后代」：`Placement` 插入的是整棵宿主子树，后代随节点一起进文档，与定位无关。同篇两处口径互相否定，按 L248 排查会盯错对象。
- 建议：两处统一为「向上找宿主父级 + 向后找宿主兄弟，找不到兄弟就 `appendChild` 到父容器末尾」，并保留 L313 关于 `getHostSibling` 跳过 Fragment/Portal 的说法。

#### [硬错] 「错误边界只能捕获 render 阶段的错误」与 React 18 实现不符
- 位置：L315-L319（难点三「原因」）
- 原文：> 原因：错误边界只能捕获 render 阶段的错误。commit 阶段的 layout 副作用抛错时，React 已经完成了部分 DOM 写入，无法回滚到一致状态，只能向上抛出导致整棵树卸载。
- 问题：commit 子阶段对每个 layout effect 都包了 `captureCommitPhaseError`，它会沿 `fiber.return` 向上找到带 `getDerivedStateFromError`/`componentDidCatch` 的边界并同步渲染 fallback——layout effect 里的同步抛错是**能**被边界接住的。整树卸载白屏只发生在「没有边界覆盖」或「错误抛在边界自身/异步回调（如 `setTimeout`）」时。以这句话作为原因，会把读者引向错误结论（「commit 阶段错误一律不可捕获」）。
- 证据/复现：`facebook/react@v18.2.0 ReactFiberWorkLoop.new.js` 导出 `captureCommitPhaseError`，实现中遍历 `fiber.return` 命中 `getDerivedStateFromError`/`componentDidCatch` 后 `enqueueUpdate(createClassErrorUpdate(...))`；只有在无人捕获时才在 `commitRootImpl` 末尾 `if (hasUncaughtError) { ... throw error; }`。调用点在 `ReactFiberCommitWork` 的 `commitLayoutEffectOnFiber → commitHookEffectListMount`。
- 建议：原因改为「该报错落在没有边界覆盖的子树 / 边界自身，或 `ref.current` 为 null 说明节点未挂载」；同时保留「layout effect 里做空值保护」的解法（这部分是对的）。

#### [严谨性] API 速览把 host config 的函数挂在 `ReactFiberCompleteWork.js` 名下
- 位置：L420、L422
- 原文：> | `createInstance` | `ReactFiberCompleteWork.js` | 创建 DOM 元素 |；> | `prepareUpdate` | `ReactFiberCompleteWork.js` | 算新旧 props 差异，返回载荷 |
- 问题：两者都是 `react-dom` 宿主配置（`ReactDOMHostConfig.js`）的导出，`ReactFiberCompleteWork.js` 只是调用方；`appendAllChildren`、`bubbleProperties`、`markUpdate` 才属于后者。
- 建议：所属列改为「`react-dom` host config（被 `ReactFiberCompleteWork` 调用）」，或单列一栏区分「定义处 / 调用处」。

### 3. 深入前端-React18-forwardRef与useImperativeHandle.md

#### [严谨性] 课堂用语残留 4 处
- 位置：L59、L97、L150、L226
- 原文：> 课堂上演示过一个失败的写法……（L59）；> 课堂上第一次写这段代码时就是在这里卡住……（L97）；> 课堂上用这个写法演示了多节点引用的场景……（L150）；> 课堂上在讲 `forwardRef` 时还顺带用了一个细节……（L226）
- 问题：授课场景叙述，对外发布不合体；且 4 处都承担了正文信息（失败写法、泛型顺序踩坑、多节点引用对照、`useId` 的 SSR 动机），删掉后需要补成「实践/常见错误」的客观表述。
- 建议：统一改为「一个常见失败写法是……」「第一次写这段代码最容易卡在这里……」「成熟组件库里常见两种写法……」等。

#### [严谨性] 「运行起来却报错，提示 `ref` 不是一个 prop」与真实告警不符
- 位置：L59（另见 L65、L385）
- 原文：> 从代码上看是通的，运行起来却报错，提示 `ref` 不是一个 prop。
- 问题：React 18 在这里给的是开发期 warning「Function components cannot be given refs. Attempts to access this ref will fail. Did you mean to use React.forwardRef()?」，不抛异常、渲染不中断，`props.ref` 只是 `undefined`。写成「报错 / ref 不是一个 prop」读者按文案搜不到，也会误判为运行期崩溃。
- 建议：引用真实告警原文，并注明「dev 环境 warning，props.ref 为 undefined，不会中断渲染」。

#### [严谨性] `useRef` 的返回类型与 `RefObject/MutableRefObject` 的说法对不上
- 位置：L277、L446（对照 L158 表格「挂载前 `current` 为 `null`」）
- 原文：> | `React.MutableRefObject<T>` | 可写 ref 类型 | `useRef` 的返回类型 |（L277）；> 答：`useRef` 返回的是可写容器，类型为 `MutableRefObject`；转发场景用的是只读的 `RefObject`，赋值会报类型错误。（L446）
- 问题：React 18 类型里有两条重载——`useRef<T>(initial: T)` 返回 `MutableRefObject<T>`，而最常用的 `useRef<HTMLInputElement>(null)` 返回的是 `RefObject<T>`（`current` 只读）。文中「`useRef` 返回 `MutableRefObject`」对 null 初始化这一支不成立，与 L158「挂载前 `current` 为 null」的示例自相矛盾；React 19 起 `RefObject.current` 已可写，这条口径也要标版本。
- 建议：按两种重载分别写；补一句「React 19 类型里 `RefObject.current` 可写，`MutableRefObject` 已标记废弃」。

### 4. 深入前端-React18-lane优先级模型与可中断渲染.md

#### [硬错] lane 位号表整体左移一位，第 5 位是 `TransitionHydrationLane` 不是 `TransitionLanes`
- 位置：L82-L86（对照 L68-L72 代码块、L90「16 个位」）
- 原文：> | `TransitionLanes` | 5 至 20 | 过渡，可被打断 | …… | `RetryLanes` | 21 至 25 | …… | `SelectiveHydrationLane` | 26 |……（`IdleLane` 29、`OffscreenLane` 30）
- 问题：与 18.2 常量不符，系统性左移一位：bit5 是 `TransitionHydrationLane`，`TransitionLane1..16` 实际占 bit6–21；Retry 是 bit22–26；`SelectiveHydrationLane` 是 bit27；`IdleHydrationLane` 是 bit28（表里漏掉，只用 L88 一句「还有几个 Hydration 结尾的 lane」带过）；Idle 29、Offscreen 30 这两行才是对的。表与 L68-L72 的代码块（只给到 bit4）拼不成连续的 31 位。
- 证据/复现：`v18.2.0 ReactFiberLane.new.js`：`TransitionHydrationLane = 0b0000000000000000000000000100000`(bit5)、`TransitionLane1 = 0b0000000000000000000000001000000`(bit6)、`TransitionLane16 = 0b0000000001000000000000000000000`(bit21)、`RetryLanes = 0b0000111110000000000000000000000`(bit22–26)、`SelectiveHydrationLane`(bit27)、`IdleHydrationLane`(bit28)、`IdleLane`(bit29)、`OffscreenLane`(bit30)、`TotalLanes = 31`。
- 建议：按源码改表，并把位 1/3/5/28 的 Hydration 镜像档位单列一行说明，避免读者按表去读 `0b` 常量时对不上。

#### [硬错] 过期窗口的数字错：Sync 不是「立即过期」，Default 也不是「几百毫秒」
- 位置：L427、L522
- 原文：> 不同的 lane 有不同的过期时长。`SyncLane` 立即过期，`TransitionLane` 给的窗口最长（几百毫秒到几秒）（L427）；> `SyncLane` 立即过期，`DefaultLane` 几百毫秒，`TransitionLane` 窗口最长（L522）
- 问题：`computeExpirationTime` 实际只有三档：Sync/InputContinuous(+Hydration) → `currentTime + 250`；Default(+Hydration)/Transition(Hydration + Lane1-16) → `currentTime + 5000`；Retry1-5、SelectiveHydration、Idle(+Hydration)、Offscreen → `NoTimestamp`（永不过期）。所以 ① Sync 是 250ms 窗口，不是「立即过期」；② Default 与 Transition 同为 5000ms，「几百毫秒」错一个数量级；③ 「窗口最长」的是 Retry/Idle/Offscreen（永不过期），不是 Transition。
- 证据/复现：`v18.2.0 ReactFiberLane.new.js computeExpirationTime`：`case SyncLane: case InputContinuousHydrationLane: case InputContinuousLane: return currentTime + 250;` / `case DefaultHydrationLane: case DefaultLane: … TransitionLane16: return currentTime + 5000;` / `case SelectiveHydrationLane: case IdleHydrationLane: case IdleLane: case OffscreenLane: return NoTimestamp;`
- 建议：按 250 / 5000 / 永不过期 三档重写两处；「立即过期」若要保留，只能在 `expiredLanes` 转同步的语义下说（而 Sync 本来就是同步，本无需过期）。

#### [硬错] 两个堆不是都按 `expirationTime` 排序
- 位置：L258
- 原文：> Scheduler 维护两个堆：`taskQueue` 存已到期可执行的任务，`timerQueue` 存还没到执行时间的延迟任务。两者都按 `expirationTime` 排序，取最小值用堆的 `peek`，O(1)。
- 问题：`timerQueue` 的排序键是 `startTime`，到期转入 `taskQueue` 时才改成 `expirationTime`。「延迟任务按计划开始时间先后解冻」正是靠这个区别，说成同一个键就丢掉了 `advanceTimers` 的意义；另外 `peek` 是 O(1)，但 `pop/push` 是 O(log n)，只给 O(1) 会让人误判整条调度成本。
- 证据/复现：`v18.2.0 packages/scheduler/src/forks/Scheduler.js`：延迟分支 `newTask.sortIndex = startTime; push(timerQueue, newTask);`；`advanceTimers` 里 `timer.sortIndex = timer.expirationTime; push(taskQueue, timer);`。
- 建议：改为「`taskQueue` 按 `expirationTime`、`timerQueue` 按 `startTime` 建堆；`peek` O(1)，进出堆 O(log n)」。

#### [硬错] `getLowestPriorityLane` 的空集守卫写错，传入 0 返回 -2147483648
- 位置：L118-L120
- 原文：> function getLowestPriorityLane(lanes) { return lanes < 0 ? NoLanes : 1 << (31 - Math.clz32(lanes)); }
- 问题：守卫条件错了。空集时 `Math.clz32(0) = 32`，`31 - 32 = -1`，`1 << -1` 等价于 `1 << 31`，返回 -2147483648；而 `lanes < 0` 对 Lanes 永远为假（Lanes 恒非负），守卫形同虚设。React 的写法是按下标判空：`const index = 31 - clz32(lanes); return index < 0 ? NoLanes : 1 << index;`。
- 证据/复现：`/tmp/t1.js`（Node v22.23.4）输出 `article(0) = -2147483648`、`react(0) = 0`；正常输入一致：`article(0b10000) = 16`、`article(0b10100) = 16`。
- 建议：按源码改成 `index < 0` 判空，并顺手说明「该函数只在 lanes 非空时调用」的调用约定。

#### [存疑] React 18.2 里是否真有 `getLowestPriorityLane` 这个导出
- 位置：L94、L117-L120（「lane 的所有逻辑都建立在五个函数上」）
- 原文：> lane 的所有逻辑都建立在五个函数上，全部是位运算。
- 问题：在 `v18.2.0 ReactFiberLane.new.js` 中检索 `getLowestPriorityLane` 返回 NOT FOUND，同文件能正常检出 `getHighestPriorityLane` 与 `pickArbitraryLaneIndex`。若 18.2 确无此导出，则「五个基本操作」与「所有逻辑都建立在此」的口径不成立（更像新版本才补的函数）。
- 缺什么：需要在 18.2 全量源码（含 `.old.js`）里 grep 确认；本轮是通过 WebFetch 概括检索，存在漏检可能，故只标存疑。
- 建议：核实后要么删掉该条，要么标注「React 19 起新增 / 供取最低档使用」，并把「五个」改成与实际导出一致的数量。

#### [严谨性] `claimNextTransitionLane` 不是「取空闲位」，也不存在「归还」
- 位置：L178（另见 L90、L475）
- 原文：> `claimNextTransitionLane` 在一个 16 位的环形游标上取下一个空闲位。用完一轮再从头开始，保证同时存在的 transition 数量不超过池子大小。
- 问题：实现是 `nextTransitionLane <<= 1`，超出 `TransitionLanes` 掩码就回到 `TransitionLane1`，全程不检测某位是否被占用，也没有归还动作。超过 16 个并发 transition 时不同 transition 会**复用同一位**，结果是被合并成同一次渲染，而不是「数量被限制在池子大小」。
- 建议：改为「轮转分配、不检测占用；并发 transition 超过 16 个会复用同一位，表现为被合并处理」。

#### [严谨性] Demo 的 `workLoop` 循环条件被改成 `!enableProfiling`，开 profiling 时不执行
- 位置：L265
- 原文：> while (currentTask !== null && !enableProfiling) {
- 问题：Scheduler 的真实条件是 `currentTask !== null && !(enableSchedulerDebugging && isSchedulerPaused)`；`enableProfiling` 只在循环体内包裹打点。照文中的写法，一旦 `enableProfiling` 为真，循环一次都不进入——与「简化后等价」的意图相反，读者复制这段会得到空跑。
- 建议：写成 `while (currentTask !== null)`，或保留真实的 debug 条件并注明 `enableProfiling` 只用于打点。

#### [严谨性] 「每次都产生新的 `InputContinuousLane`」与 lane 是固定位的模型矛盾
- 位置：L394
- 原文：> 用户连续输入时，每次都产生新的 `InputContinuousLane`，`getNextLanes` 永远先处理它
- 问题：连续输入映射到的是同一个固定位，变化的是 `pendingLanes` 里不断被或上的同一批工作，不存在「新 lane」。写成「新 lane」会让读者以为 lane 会随事件无限增长，也会误判 L475「16 位池轮转」的适用范围。
- 建议：改为「每隔一帧都往 `pendingLanes` 或上同一位 `InputContinuousLane`，`getNextLanes` 每次都先返回它」。

### 5. 深入前端-React18-monorepo的workspace协议与turbo任务图.md

#### [硬错] `link:` 协议建立的是符号链接，不是硬链接
- 位置：L68（对照 L60、L70）
- 原文：> | `link:../hooks` | 硬链接到相对路径 | 临时联调，不推荐入库 |
- 问题：`link:` 是「指向本地目录的符号链接」协议，硬链接/拷贝是 `file:`（对目录）的语义。本文自己在 L60「找到就建软链接」、L70「`packages/ui/node_modules/@ui-kit/hooks` 是一个指向 `packages/hooks` 的符号链接」都用的是软链接口径，表格这一行把 `link:` 说成硬链接，与全文相反，也让「临时联调」的动机（链接实时生效才适合联调）讲不通。
- 证据/复现：`yarnpkg.com/protocol/link` 原文：「The `link:` protocol lets you connect your project to an external directory」「If you need to symlink to a *package*, use portals instead」——即对目录建符号链接。pnpm 对 `link:` 与 `file:` 的区分同为「符号链接 vs 硬链接」，此条 pnpm 原文本轮未取到，标需二次复核。
- 建议：改为「`link:` 到相对路径，建符号链接、绕过包名解析」。

#### [存疑] 「两个包互相依赖 pnpm 会报循环依赖并拒绝安装」
- 位置：L235（另见 L250、L263）
- 原文：> 两个包互相依赖会怎样？答：pnpm 会报循环依赖并拒绝安装，必须抽出一个更底层的包打破环。
- 问题：结论缺依据。workspace 内互相写 `workspace:*` 会生成双向软链接，是否在安装阶段直接失败（而不是装得上、运行期才出现循环初始化）需要核实；而 L250/L263 说的「turbo 报循环依赖」发生在建图阶段，两处把不同环节的「循环依赖」混成同一个报错主体。
- 缺什么：pnpm 对 workspace 环形依赖的实际行为与错误码（需装 pnpm 实测，例如是否出现 `ERR_PNPM_...CYCLIC...`）。
- 建议：补错误码与实测版本；若安装阶段不拦，改写为「pnpm 能装，但 turbo 建图会报环，必须在依赖声明层面破环」。

#### [严谨性] 「四处硬伤」第四条自认是正确示范，与标题和纲要矛盾
- 位置：L175（标题）、L183（第四条）、L23（纲要）
- 原文：> 第四处是 `dev` 任务的 `cache` 与 `persistent` 只配了一个。仓库里 `dev` 两个都配了，属于正确示范；但很多项目抄配置时只抄了 `persistent: true`，结果开发服务器启动后 turbo 日志里一直有缓存写入的告警。
- 问题：既然「仓库里两个都配了」，这条就不是「真实仓库里的硬伤」，标题（四处硬伤）与纲要（L23）都名不副实，属于凑数条目；后半句「日志里一直有缓存写入的告警」也没有可核对的出处（turbo 对 persistent + cache 的实际反馈需要证据）。
- 建议：标题改为「四处易错点（第四处为正确示范的对照）」，或补一个仓库里真实存在的第四处。

#### [严谨性] 「素材里」「`/tmp`」是课程/本地环境残留
- 位置：L177
- 原文：> 素材里讲组件库结构时提到「core 放核心代码」，实际仓库里这个目录建了但没有 `package.json`，`/tmp` 里也没有任何源码。
- 问题：「素材里」指课程素材、「/tmp」指审核/复现用的临时目录，都是外部上下文残留，读者无从核对；把 `/tmp` 写进正文还会被误读成正式仓库路径。
- 建议：改为「仓库的结构文档里写着 core 放核心代码，但该目录只有空目录、没有 `package.json`」，删掉 `/tmp` 与「素材」。

#### [严谨性] 「搞混 `^` 会成环」的因果链讲乱了
- 位置：L116
- 原文：> 把两者搞混，会出现「`hooks` 的构建被 `ui` 的构建触发」这种反向依赖，图里成环，turbo 直接报循环依赖。
- 问题：不带 `^` 的同名任务在 `build` 配置里等于**任务自依赖**（`build` 依赖 `build`），turbo 报的是这个自环；而「hooks 的构建被 ui 触发」是 `package.json` 里依赖方向写反造成的反向边，跟 `^` 无关。两种错因被揉成一句，对应的修复动作也不同，读者照着改会改错地方。
- 建议：拆成两句：① 同名任务不带 `^` = 自依赖，直接报环；② 反向依赖来自 `dependencies` 声明方向，跨包依赖只能沿 `dependencies` 单向流动（L250 的说法可复用）。

#### [严谨性] 开场的「六次构建压成两次」全文无对应
- 位置：L3
- 原文：> 后者决定六次构建能不能压缩成两次、第二次能不能直接命中缓存。
- 问题：全文没有六次/两次的对应关系可核：结构是 hooks + ui + website + demos（另有 core 空目录），任务图 L130-L147 只有 4 个 `build` 节点，一改到底的失效范围是 4 个而不是 6 个。这个数字无法自证，属于模板化开场。
- 建议：改成与图一致的说法（「hooks → ui → website/demos 三段链路，一次改动最多脏三个下游」），或删掉具体次数。

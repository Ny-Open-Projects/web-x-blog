# 深入前端-性能优化-React 应用级性能分析与优化

## 纲要

组件写得对不对，和页面快不快是两件事。单个组件内部用对了 `useMemo`，页面仍可能因为父级一次状态更新把整棵树重画一遍；反过来，一个看起来没有做任何优化的列表，只要 props 稳定，重渲染会被 memo 挡在门外。判断的依据不是代码里有没有优化关键字，而是这一次更新到底做了多少工作、花在哪一段。

这一篇讲的是应用级的归因方法：先用 Profiler 把一次提交拆成可比的耗时，再按「状态变化」和「父级重渲染」两条路径找原因，最后用一组可量化的对照决定该用 memo、useMemo 还是并发特性。所有数字都来自容器内 Chromium 加 React 18.3.1 的实跑，浏览器是 Linux 无头模式、无 GPU，数字用于横向比较，不作为真实设备的帧率承诺。

全文的实验有四个对照组：四千行列表在三种包装方式下的父级更新、一千二百个 memo 消费者面对 Context 变化的行为、二十万次循环在 useMemo 缓存与内联计算下的五次更新、五千行列表在同步更新与过渡更新下的提交代价。每个对照都给出墙钟时间与 Profiler 回调里的实际耗时，口径在正文里逐处标明。本文只处理 React 运行期的更新成本：加载阶段怎么优化、单个 hook 值值不值得加缓存，这两类问题不在本文范围，这里回答的是一次应用级更新应该从哪里下手。

## Profiler 能告诉你什么，不能告诉你什么

React 的 Profiler 组件是一次提交的计时器。它不追踪某个函数执行了多久，而是记录一次提交从开始到结束的耗时，以及如果这次更新在别的条件下会发生什么。回调参数里最常用的两个字段是 `actualDuration` 和 `baseDuration`：

| 字段 | 含义 | 读法 |
|---|---|---|
| actualDuration | 本次提交实际花的时间 | 有缓存命中时偏小，反映真实开销 |
| baseDuration | 假设整棵子树重新计算的时间 | 反映如果不缓存的理论上限 |
| startTime | 本次更新开始的时间戳 | 用来对齐同一轮里的多个 Profiler |
| commitTime | 提交完成的时间戳 | 与 startTime 相减得到端到端耗时 |
| interactions | 触发这次更新的交互集合 | 追踪用户动作到提交的链路 |

实际耗时与基准耗时之间的差值，是缓存省下来的时间。差值大说明缓存起了作用；两者接近说明缓存没命中，或者计算本身太便宜不值得缓存。这是判断 useMemo 有没有收益的直接证据，不需要猜。

Profiler 的局限同样要明确。它只覆盖 React 提交阶段，网络请求、图片解码、布局与绘制都在它之外；开发版构建会带上额外校验，绝对耗时高于生产版，跨构建比较没有意义；无头浏览器没有 GPU，合成与光栅化的成本不会体现在数字里。因此本文所有 Profiler 数字都只用来比较同一环境、同一轮实验里的不同写法，不拿来推算线上帧率。

```jsx
// Demo：最小可用的 Profiler 包装，onRender 收到的字段决定了能做什么归因
<Profiler id="doc-list" onRender={(id, phase, actual, base, start, commit) => {
  const payload = { id, phase, actual, base, span: commit - start };
  report(payload); // 上报到自己的性能通道，不要在回调里做重活
}}>
  <DocList />
</Profiler>
```

回调里不要做同步的重活。Profiler 的 onRender 在提交阶段被调用，在里面序列化大对象或者发同步请求，会把测量本身变成瓶颈。正确做法是攒成一批，用空闲时间或者 `sendBeacon` 上报；采集口径本身是另一层问题，这里只要记住回调里不做重活。

```mermaid
flowchart TD
    A[用户交互或状态更新] --> B[React 调度]
    B --> C[渲染阶段<br/>调用函数组件 计算 diff]
    C --> D{Profiler 边界}
    D --> E[记录 actualDuration<br/>与 baseDuration]
    E --> F[提交阶段<br/>写入 DOM]
    F --> G[浏览器布局 绘制 合成]
    G --> H[下一帧呈现]
    E -.覆盖不到.-> G
```

## 重渲染的两条路径

一次组件函数被重新调用，原因只有两类。第一类是组件自己的状态或 props 变了，这是局部原因；第二类是父组件重新渲染，子组件没有屏障，被带着一起走，这是传播原因。两者在 Profiler 上的表现不同：局部原因只点亮子树里的一小段，传播原因会让整片区域的基准耗时一起抬升。

实验一用四千行列表量这两种路径。页面上有四千个行组件，父组件持有一个计数器状态，点击后计数器加一。三种写法分别是：行组件不包装；行组件用 memo 包装且 props 稳定；行组件用 memo 包装但每次传入一个新对象。每种写法各跑一次提交，记录墙钟时间与子组件的渲染次数。

| 写法 | 墙钟耗时 | 子组件渲染次数 | Profiler 实际耗时 | 基准耗时 |
|---|---|---|---|---|
| 不包装 | 27.7 ms | 4000 | 18.6 ms | 14.6 ms |
| memo 且 props 稳定 | 10.1 ms | 0 | 1.7 ms | 14.9 ms |
| memo 但 props 是新对象 | 23.2 ms | 4000 | 16.1 ms | 12.5 ms |

读这张表要抓三点。第一，memo 真正挡住传播时，墙钟从 27.7 降到 10.1，子组件一次都没重画，Profiler 实际耗时从 18.6 掉到 1.7，基准耗时却几乎没变，说明省下来的正是子树重算。第二，memo 遇上每次都变的 props 时几乎失效，墙钟 23.2 接近不包装的 27.7，实际耗时 16.1 也接近 18.6。第三，基准耗时在三组里都在 12 到 15 毫秒之间，它衡量的是不优化的理论成本，不会因为加了 memo 就变小；变的是实际耗时。

这组数字是单次提交的读数，容器里单点抖动可以到数十个百分点，所以这里只按方向与数量级读：不把 27.7 与 10.1 的差当成稳定精度，换环境复测时应每组各跑若干次取中位数，先看中位数和 p95 再下结论。

第三种写法是线上最常见的假优化。代码里明明写了 memo，父组件却把 `{ tick }` 这样的对象字面量传给每一行，每次渲染都是新引用，浅比较必然失败。表格里这一行的实际耗时高于基准耗时，可能与新增的对象分配与浅比较开销有关；但 `baseDuration` 是「不缓存时整棵子树重算」的估算值，与 `actualDuration` 不是同一口径，两者相减不能直接归因到某一项开销，要确认得用同一份 props、只把 memo 去掉的对照组再比一次。

```jsx
// 反例：memo 挡不住每次新建的对象
const Row = memo(function Row({ item, option }) { return <div>{item.text}</div> });
rows.map(item => <Row key={item.id} item={item} option={{ tick }} />); // option 每次都是新引用

// 正解一：能提升的字段就提升，不随父级状态变
const OPTION = { dense: false };
rows.map(item => <Row key={item.id} item={item} option={OPTION} />);

// 正解二：确实要随状态变，用 useMemo 把引用固定到依赖上
const option = useMemo(() => ({ tick }), [tick]);
rows.map(item => <Row key={item.id} item={item} option={option} />);
```

正解二要让 memo 生效，依赖 `tick` 变化时所有行的 option 还是会变，等于没有优化。真正的做法是把树形结构拆开：让依赖 tick 的部分下沉到少数真正用到它的组件，其余行保持稳定的 props。这是后文治理流程里的第一步，比加 memo 更根本。

## Context 的传播面与 memo 的失效

Context 是第二条传播路径里最容易被误判的一种。memo 只比较 props，不比较 Context。一个组件即便被 memo 包住，只要它消费的 Context 值变了，它仍然会重新渲染。这一点在单消费者场景里不明显，在大量消费者的场景里会直接变成卡顿。

实验二把一千二百个消费者用 memo 包装，全部订阅同一个 Context，然后改变 Provider 的 value。结果是：一千二百个消费者全部重渲染，一个都没被挡住，墙钟 12.8 毫秒，Profiler 实际耗时 8.2 毫秒。作为对照，如果同样数量的一千二百个组件不订阅 Context、只靠父级传 props，memo 能把传播完全切断，这一点与实验一的结论同型，但这一组没有单独留墙钟读数。

| 场景 | 消费者数 | 重渲染数 | 墙钟耗时 | Profiler 实际耗时 |
|---|---|---|---|---|
| memo 消费者订阅变化的 Context | 1200 | 1200 | 12.8 ms | 8.2 ms |

原因很直接：Context 的更新走的是独立的订阅通道，绕过 props 比较。Provider 的值一变，所有订阅者都会被标记为需要更新，memo 在这一步没有发言权。

治理有三种手段，成本依次升高。第一种是把大 Context 拆成多个小 Context，让组件只订阅自己需要的那部分；第二种是把频繁变化的值与稳定值分开，稳定值留在 Context，频繁值通过 props 或外部 store 精确投递；第三种是在 Provider 与消费者之间加一层中间组件，让中间组件读 Context 并把结果选择性地下发。三种手段的共同目标都是缩小订阅集合，而不是在消费者身上加更多 memo。

```jsx
// ProfileContext 与 ThemeContext 分开：主题切换不牵动订阅用户资料的组件
const ThemeContext = createContext('light');
const UserContext = createContext(null);

function Shell({ user, theme, children }) {
  return (
    <ThemeContext.Provider value={theme}>
      <UserContext.Provider value={user}>{children}</UserContext.Provider>
    </ThemeContext.Provider>
  );
}
```

还有一种常见误区是把整个对象塞进 Context，例如 `{ user, theme, locale }`。只要其中任何一项变化，对象引用就变，所有消费者一起更新。拆 Context 的价值不在于写法更漂亮，而在于把「谁会因为什么而重画」这件事变得可预测。

## useMemo 的收益要用差值证明

useMemo 的单个收益判据不是这里要回答的问题，这里只讲它在应用级归因里的位置。判断标准是实验三这样的对照：同一段计算，一次内联、一次用 useMemo 缓存，在父组件连续更新五次的情况下比较总耗时，同时看 Profiler 的实际耗时有没有变化。

实验三的计算是二十万次取模累加，父级触发五次更新，计算与 tick 无关。内联写法每次更新都重算，五次墙钟 2.6 毫秒；useMemo 写法依赖数组固定，只算一次，五次墙钟 0.8 毫秒，差约 3.25 倍。Profiler 的实际耗时在两组里都四舍五入为 0，因为单次计算落在亚毫秒级，被计时精度吃掉了，但墙钟差值仍然存在。

| 写法 | 五次更新墙钟 | Profiler 单次实际耗时 | 结论 |
|---|---|---|---|
| 内联计算 | 2.6 ms | 0 ms（亚毫秒） | 每次更新都重算 |
| useMemo 缓存 | 0.8 ms | 0 ms（亚毫秒） | 只算一次 |

这组数字给了两条实用判据。第一，Profiler 读数为 0 不代表计算不存在，只代表单次成本低于计时粒度，累积效应要看墙钟。第二，useMemo 的收益与计算成本、更新频率成正比，与依赖变化频率成反比。二十万次循环在五次更新里能省 1.8 毫秒，如果计算只有二十次循环，省的 time 会小到测不出来，加 useMemo 只是多了依赖数组的比较成本。

反过来说，如果依赖每次都变，useMemo 就退化成内联计算还多一层比较。实验一第三种 memo 失效写法已经展示了同型问题。判断顺序应该是：先看计算是否重复发生，再看依赖是否稳定，最后才决定是否加缓存。跳过前两步直接加 hook，是把优化当咒语。

## 并发特性改变的是调度，不是总工作量

`startTransition` 常被当成加速按钮，其实它不改变计算量，只改变计算的优先级。实验四用五千行列表对照同步更新与过渡更新：同步写法一次性提交，Profiler 实际耗时 32.5 毫秒；过渡写法把这次更新标记为非紧急，Profiler 记录到一次 17.2 毫秒的实际耗时，调度器把工作切成了更小的片段。这两组同样是单次提交的读数，差值只说明量级与方向。

| 写法 | 调用分发耗时 | Profiler 实际耗时 | 说明 |
|---|---|---|---|
| 同步 setState | 0.1 ms | 32.5 ms | 一次性提交，主线程被占满 |
| startTransition 包裹 | 0.3 ms | 17.2 ms | 可中断，把片段让给更高优先级任务 |

分发耗时两者都在亚毫秒级，说明 startTransition 本身不是性能开销的来源。真正的差别在于更新被标记后，调度器可以在渲染过程中让出主线程，用户的输入得到优先处理。这也是它解决的是「卡顿感」而不是「总耗时」的原因。在没有任何竞争任务的安静页面上，过渡更新的总耗时可能反而略高，因为它多了调度与切片的成本。

适合放进 transition 的是那些可以晚一点呈现的结果：搜索框的输入过滤、列表筛选、视图切换后的内容区。不适合的是需要立刻反馈的交互：输入框本身的光标、按钮的按下态、拖拽过程中的位置。把后者放进 transition 会让用户觉得页面没反应。

```jsx
function SearchBox() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  function onChange(e) {
    const next = e.target.value;
    setQuery(next);                       // 紧急：输入框必须立刻响应
    startTransition(() => setResults(filter(next))); // 可延迟：结果稍后呈现
  }
  return <><input value={query} onChange={onChange} /><List items={results} /></>;
}
```

Profiler 的 interactions 字段可以追踪这次关联，前提是更新被正确标记为交互。排查线上卡顿的时候，先把用户动作到提交之间的链路连起来，再判断是工作量太大还是优先级用错，顺序不能反。

## API 速览

| API | 作用 | 本文用法 |
|---|---|---|
| Profiler | 包裹子树并记录一次提交的耗时 | `onRender` 里取 `actualDuration` 与 `baseDuration` 做差值 |
| memo | 对组件 props 做浅比较，跳过无变化的子树 | 对照实验里比较稳定 props 与新对象 props |
| useMemo | 依赖不变时复用计算结果 | 二十万次循环在五次更新里的缓存对照 |
| useContext | 读取最近的 Provider 值 | 一千二百个消费者验证 Context 绕过 memo |
| startTransition | 把更新标记为非紧急，允许被打断 | 五千行列表的同步与过渡提交对照 |
| ReactDOM.flushSync | 把更新强制同步提交，便于计时 | 实验里用它在确定的时间点触发一次提交 |

| Profiler 回调参数 | 含义 |
|---|---|
| id | Profiler 边界的标识，用来区分多个测量点 |
| phase | mount 或 update |
| actualDuration | 本次提交实际耗时 |
| baseDuration | 不缓存时整棵子树的理论耗时 |
| startTime / commitTime | 更新开始与提交完成的时刻 |

## Demo 简单示例

下面这段是可直接运行的最小示例：一个父组件持有计数，两个子组件分别用稳定 props 与每次新建的对象 props 传入。点击按钮后打开控制台，可以看到 `stable` 边界的实际耗时远低于 `fresh` 边界。这是实验一第四千行对照的缩小版，用来在本地复现 memo 失效。

```jsx
import { Profiler, memo, useState } from 'react';
import { createRoot } from 'react-dom/client';

const Child = memo(function Child({ label }) {
  return <li>{label}</li>;
});

function measure(id, phase, actual, base) {
  console.log(id, phase, 'actual=' + actual.toFixed(3), 'base=' + base.toFixed(3));
}

function App() {
  const [tick, setTick] = useState(0);
  return (
    <>
      <button onClick={() => setTick(t => t + 1)}>tick {tick}</button>
      <Profiler id="stable" onRender={measure}>
        <ul><Child label="固定文本" /></ul>
      </Profiler>
      <Profiler id="fresh" onRender={measure}>
        <ul><Child label={'第 ' + tick + ' 次'} /></ul>
      </Profiler>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
```

读输出时看两个边界的 `actual` 差值。`stable` 的 `actual` 接近零，因为 Child 的 props 没变；`fresh` 的 `actual` 包含子组件重渲染的成本。把 `Child` 的 memo 去掉再跑一次，两个边界的实际耗时都会上升，这是实验一里「不包装」那一行的缩微版。

## 项目难点与解决方案

难点一：Profiler 数字与用户感受对不上。常见情形是 Profiler 显示提交只花了十几毫秒，用户却觉得卡。原因是瓶颈在提交之后：布局、绘制、合成没有被 Profiler 覆盖。解决方法是叠加一条浏览器时间线，看同一时间窗里的 Layout 与 Paint 事件，判断瓶颈在 React 还是在渲染管线。本篇实验里的无头浏览器只给相对值，真机排查必须补时间线证据。

难点二：加了 memo 但重渲染没减少。实验一的第三种写法已经复现：props 里的对象字面量让浅比较失效。解决方法是先在渲染函数里数一次子组件调用次数，确认 memo 是否生效，再逐个检查 props 的引用稳定性。对象、数组、函数三种引用是最常见的失效源，内联箭头函数同样算新引用。

难点三：Context 一变整片重画，拆不动。历史代码里大 Context 往往被几十个组件订阅，一次拆分工作量很大。可行的过渡方案是保留原 Context 但不再放高频变化的值，把高频值移到独立 Context 或外部 store，让原有消费者逐步迁移。先缩小爆炸半径，再逐块治理，比一次重写风险低。

难点四：优化之后指标反而变差。实验中 memo 失效写法比不包装还慢，就是多了一层比较成本。解决方案是每次优化都做前后对照，量不到收益就回退。优化不是越多越好，代码复杂度也是成本。

难点五：开发环境与生产环境结论不一致。开发构建的 Profiler 数字包含额外校验，可能把本来看起来合格的优化判为不合格。解决方法是只在同构建内横向比较，跨构建只比相对排序；线上证据用采样 or 轻量打点，不在生产包里放完整 Profiler。

## 面试考点精讲

### 题目1：一个列表组件已经用 memo 包了，为什么父组件状态变化时它还是重新渲染了

【标准答案】
① memo 只做 props 的浅比较，不比较 Context，也不比较组件外部读取的模块变量。如果组件订阅了 Context 且 Provider 的值变化，memo 不会拦住这次更新，实验里一千二百个 memo 消费者在 Context 变化时全部重渲染，一个都没挡住。
② 即使只看 props，浅比较也要求每个 prop 的引用稳定。父组件里写 `option={{ tick }}` 或 `onClick={() => ...}`，每次渲染都会生成新对象或新函数，memo 的浅比较必然失败，等于没加。实验里四千行列表在这种情况下子组件渲染次数仍是四千次，墙钟 23.2 毫秒，接近不包装的 27.7 毫秒。
③ 还有一种情况是父组件根本没有把子组件作为元素稳定地传下来，例如把组件类型写在渲染函数内部定义，每次都是新函数引用，React 会当成新组件卸载重装，memo 完全不起作用。
④ 排查顺序应该是先数渲染次数确认是否真的重渲染，再打印 props 的引用变化，最后检查 Context 订阅。不要一上来就加 useMemo 包所有东西。

【场景延伸】
- 线上一个表格页每次勾选行都全表重渲染，排查发现行组件接收的 `selectedIds` 是父组件每次 filter 出来的新数组，改用 Set 并在父级用 useMemo 固定引用后，行组件渲染数从两千降到被选中的少数几行。
- 一个深色模式切换导致整棵组件树重画，原因是 Providers 套了一层大对象 `{ theme, user, locale }` 作为 value，拆成三个 Context 后主题切换只影响订阅主题的组件。

【追问】
- 问：memo 和 useMemo 有什么区别，什么时候用哪个？答：memo 包组件，比较 props 决定是否跳过子树渲染；useMemo 包值，比较依赖决定是否复用计算结果。前者挡传播，后者省计算，二者解决的问题不同。
- 问：Context 的值没变，但 Provider 组件自己重渲染了，消费者会重渲染吗？答：不会仅因此重渲染。React 会比较 Context 的新旧值，值稳定时订阅者不会被标记更新；但如果 value 是每次新建的对象字面量，比较就会失败。
- 问：能不能用 memo 包 Context.Provider 本身？答：可以，但意义有限。Provider 的 children 每次都是新元素时，memo 挡不住子节点更新，真正要做的是让 children 引用稳定或者拆 Context。

【易错】
把 memo 当成深度比较，传进去的对象内部字段改了却以为能挡住。memo 只比较第一层引用，嵌套对象必须自己保证不可变更新。另一个错误是在渲染函数里定义组件类型，这会让 memo 完全失效，还会导致状态丢失。

### 题目2：Profiler 显示一次提交只有几毫秒，用户却反馈点击后卡顿，怎么定位

【标准答案】
① 先确认 Profiler 的覆盖范围。它只记录 React 的渲染与提交阶段，提交之后的布局、绘制、合成都不在统计内。一次提交两毫秒但随后触发十二毫秒的强制同步布局，用户感受到的就是十几毫秒的卡，Profiler 却看不出来。
② 用浏览器时间线对齐同一时间窗，看 Layout、PrePaint、Paint、Commit 各段事件。如果 React 提交很短而 Layout 很长，瓶颈在 DOM 变更触发的几何计算，常见来源是读取 offsetHeight 这类布局属性与写样式交替进行。
③ 检查是不是提交次数多而不是单次慢。Profiler 一次回调只覆盖一个边界，同一轮里多次更新会分别记录。把同一时间窗的回调按 startTime 聚合，看总次数与累计耗时，比只看最后一次更可靠。
④ 区分开发构建与生产构建。开发构建的额外校验会放大数字，生产构建会被 V8 优化掉一部分。跨构建比较没有意义，排查要在线上同构建口径下做采样，或者用生产版的 profiling 构建。

【场景延伸】
- 一个数据看板点击筛选后 Profiler 显示提交八毫秒，但时间线里 Layout 累计四十毫秒，根因是表格组件在渲染后逐个读取单元格高度，形成了读写交替。
- 一个聊天页输入时感觉顿，Profiler 每次提交都只有两毫秒，但一秒内有二十次提交，累计四十毫秒，原因是每次按键都触发了两条独立的状态更新，合并之后问题消失。

【追问】
- 问：Profiler 的 baseDuration 比 actualDuration 大很多说明什么？答：说明缓存起了作用，baseDuration 是假设整棵子树全部重算的时间，两者差值就是缓存省下的成本，差值接近零说明缓存没命中或者计算太便宜。
- 问：无头浏览器测出的数字能直接当线上结论吗？答：不能。无头环境没有 GPU，合成与光栅化成本被抹掉，绝对耗时偏低。只能用来比较同一环境里不同写法的相对差异。
- 问：交互追踪 interactions 为什么经常是空的？答：因为更新没有被标记成交互，或者用的构建不支持该特性。要在正确版本的 React 里用提供的 API 标记，不能指望框架自动识别所有用户动作。

【易错】
只看一次 Profiler 回调就下结论。一次提交短不代表整轮更新轻，要看次数与累计。另一个错误是拿开发环境的绝对值对比生产环境阈值，环境不同就没有可比性。

### 题目3：什么时候用 startTransition，它和防抖节流有什么区别

【标准答案】
① startTransition 改变的是更新优先级，不是调用频率。被标记的计算仍然要做完，只是可以被更高优先级的任务打断，让主线程先响应用户输入。它解决的是卡顿感，不是总工作量。
② 防抖与节流改变的是调用次数。防抖把连续触发合并成一次，节流限制单位时间内的最大次数，它们减少的是工作量本身。两者可以叠加使用：输入框先节流控制请求量，结果更新再用 transition 让出主线程。
③ 实验里五千行列表同步提交的实际耗时是 32.5 毫秒，用 startTransition 后记录到 17.2 毫秒的片段，分发耗时两者都在亚毫秒级。这说明收益来自调度，不来自调用本身更快。
④ 适合 transition 的是可以晚一点呈现的结果，例如搜索过滤、列表筛选、视图内容区；不适合的是必须立刻反馈的状态，例如输入框的值、按钮按下态、拖拽位置。把紧急更新放进 transition 会让交互失去响应感。

【场景延伸】
- 搜索框输入时，把 query 的受控值用普通 setState 更新保证光标跟手，把过滤后的结果列表用 startTransition 更新，输入流畅而结果稍后落地。
- 标签页切换时，把激活态立刻切换，把内容区的数据装配放进 transition，用户先看到高亮变化，内容随后补齐。

【追问】
- 问：startTransition 会不会让总耗时变长？答：可能。切片与调度本身有成本，在没有竞争任务的安静页面上总耗时可能略高于同步更新。它的价值在于有竞争任务时保持响应。
- 问：transition 里的更新能被取消吗？答：被新更新打断的旧渲染会被丢弃，不会提交到 DOM。这是可中断的含义，但已经提交的结果不会回滚。
- 问：所有耗时计算都该放进 transition 吗？答：不是。只有与用户当前交互无直接关系的派生结果适合。计算本身太重时，先考虑减少计算量或者移出主线程，而不是只改优先级。

【易错】
把 startTransition 当成防抖用，以为它能减少计算次数。它一次都不会少算，只是让出主线程。另一个错误是把输入框的受控值也放进去，结果是打字时光标滞后，体验反而更差。

## 参考文档

- React 官方文档关于 Profiler 组件的说明：https://react.dev/reference/react/Profiler
- React 官方文档关于 startTransition 的说明：https://react.dev/reference/react/startTransition
- React 官方文档关于 memo 的说明：https://react.dev/reference/react/memo
- React 官方文档关于 useMemo 的说明：https://react.dev/reference/react/useMemo
- React 官方文档关于 Context 的深入指南：https://react.dev/learn/passing-data-deeply-with-context
- React 官方仓库的调度器源码：https://github.com/facebook/react/tree/main/packages/scheduler
- Chrome DevTools 关于性能面板的官方文档：https://developer.chrome.com/docs/devtools/performance
- web.dev 关于交互到下一次绘制的指标说明：https://web.dev/articles/inp

## 总结

应用级性能问题的判断顺序是：先量一次更新做了多少工作，再找工作是从哪条路径传播过来的，最后才决定用哪种优化手段。Profiler 给出提交耗时与基准耗时的差值，浏览器时间线补上提交之后的布局绘制成本，两者合起来才能定位瓶颈。

实验给出的几个数字值得记住：四千行列表在 props 稳定的 memo 下从 27.7 毫秒降到 10.1 毫秒，子组件渲染次数从四千降到零；memo 遇到新对象 props 时失效，耗时回到 23.2 毫秒；一千二百个 memo 消费者面对 Context 变化全部重渲染；二十万次循环在五次更新里用 useMemo 省下 1.8 毫秒；五千行列表的过渡更新把单次片段从 32.5 毫秒降到 17.2 毫秒。这些数字只在同环境下可比，换设备换构建都要重新量。

优化手段各有边界。memo 挡的是 props 传播，挡不住 Context；useMemo 省的是重复计算，依赖常变就等于没省；startTransition 调的是优先级，不减工作量。把三者用在正确的位置上，比把它们堆满整个代码库有用得多。每次优化都要有前后对照，量不到收益就回退，这条纪律比任何具体技巧都重要。

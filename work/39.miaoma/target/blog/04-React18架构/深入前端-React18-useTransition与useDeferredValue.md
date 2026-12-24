# 深入前端: React18-useTransition 与 useDeferredValue

> 这两个 Hook 都在做同一件事：把一部分渲染降级，让更重要的交互先完成。区别在于降级的入口不同，`useTransition` 降级的是「一次更新」，`useDeferredValue` 降级的是「一个值」。选错了不会报错，但会出现输入框卡顿、加载状态永远为真、列表还是全量重算这些看起来毫无效果的优化。

## 纲要

- 卡顿的真正来源
  - 同步渲染占满主线程
  - 优先级缺失导致排队
- 并发的两条降级路线
  - 降级一次更新
  - 降级一个值
- `useTransition` 的用法与语义
  - `startTransition` 包裹更新
  - `isPending` 的真实含义
  - 全局 `startTransition` 与 Hook 版本的差别
- `useDeferredValue` 的用法与语义
  - 延迟副本
  - 无法访问 `setState` 时的唯一选择
- 两者的边界与常见误用
  - 受控输入不能降级
  - `async` 之后的更新不在过渡内
  - 降级不等于减少计算
- 与 `Suspense`、`memo` 的配合
- API 速览 / Demo / 难点 / 面试题 / 参考文档

## 卡顿的真正来源

浏览器的主线程只有一条。渲染一帧的时间预算大约是十六毫秒，超过这个预算，用户就会感到掉帧。React 的默认渲染是同步且不可中断的：一旦开始协调一棵大树，就必须走完整棵树才能把控制权还给浏览器。

当一个输入框的每次击键都要驱动一次万行列表的过滤与渲染时，单次渲染可能占用几十甚至上百毫秒。这段时间里输入框自身的更新排在后面，用户看到的就是「打字有延迟、光标跟不上」。

一个直观的实验是：在 `useEffect` 里用 `setInterval` 每三十毫秒调一次 `setState`，界面上是一个不断跳动的数字。这个更新本身很便宜，所以看不出问题；一旦在更新路径里加上一个耗时循环，页面立刻卡死，连刷新都困难。这个实验说明卡顿不是由某一次更新造成的，而是「高频更新加昂贵渲染」叠加的结果。

传统解法是防抖与节流，把高频输入压成低频。但防抖改变的是「什么时候算」，用户仍然要等到计算结束才能看到结果，中间那段空白由代码承担。并发渲染给的是另一条路：计算照常发生，只是把它标记成可以被打断的低优先级任务，让输入框这类紧急更新插到前面。

## 并发的两条降级路线

React 18 把更新分成不同优先级，存放在 lane 模型里。默认更新走 `DefaultLane`，`startTransition` 的更新进入 `TransitionLanes`，优先级低于点击、输入这类离散事件用的 `SyncLane`。渲染过程中如果出现更高优先级的更新，React 会中断当前渲染，先处理紧急的那个，再回来继续。

围绕这个机制，官方给了两个 Hook，入口不同。

`useTransition` 降级的是一次更新。你在 `startTransition` 的回调里调用 `setState`，这次状态变化产生的渲染就被标记为低优先级。

`useDeferredValue` 降级的是一个值。你给它一个值，它返回这个值的延迟副本，用副本去渲染昂贵的部分，副本的更新会被安排到空闲时进行。

| 维度 | `useTransition` | `useDeferredValue` |
|---|---|---|
| 降级对象 | 一次状态更新 | 一个值 |
| 前提 | 能拿到 `setState` | 拿到的是值，可能是 props |
| 是否提供 pending | 提供 `isPending` | 不提供 |
| 能否包裹多个更新 | 能，一次包裹一批 | 不能，只影响一个值 |
| 典型场景 | 切换标签页、提交筛选 | 输入框驱动的大列表 |
| 是否减少计算 | 不减少 | 不减少 |

```mermaid
flowchart TB
    A["用户击键"] --> B["setKeyword 同步更新"]
    B --> C["输入框立刻回显新值"]
    C --> D{"昂贵列表如何降级"}
    D -->|拥有 setState| E["startTransition 包裹 setList"]
    D -->|值来自 props| F["useDeferredValue 生成延迟副本"]
    E --> G["进入过渡 lane"]
    F --> G
    G --> H{"是否有更高优先级更新"}
    H -->|是| I["中断渲染，先处理紧急更新"]
    I --> G
    H -->|否| J["渲染完成并提交"]
    J --> K["isPending 复位，陈旧标记消失"]
```

两条路线的共同点是「不减少工作量，只调整顺序」。这一点必须先说清，否则很容易把它当成性能优化开关，用了发现 Profiler 里的耗时没变，就判定它无效。

## useTransition 的用法与语义

```tsx
import { useState, useTransition } from 'react';

function SearchPage() {
  const [keyword, setKeyword] = useState('');
  const [list, setList] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setKeyword(next); // 紧急：输入框必须立刻响应

    startTransition(() => {
      setList(filterAll(next)); // 非紧急：可以被打断
    });
  };

  return (
    <div>
      <input value={keyword} onChange={handleChange} />
      {isPending && <span>筛选中</span>}
      <List data={list} />
    </div>
  );
}
```

这段代码的关键是「拆成两次更新」。`setKeyword` 留在外面，因为它决定输入框显示什么，必须同步；`setList` 放进 `startTransition`，因为它决定列表内容，可以稍后。

如果把两个 `setState` 都放进 `startTransition`，输入会明显滞后甚至丢字。原因是受控输入的值由状态驱动，状态更新被降级后，React 无法保证在浏览器绘制前把新值写回 DOM，输入框显示会滞后于按键，甚至出现字符丢失。官方文档明确说明受控输入不能用过渡更新。

`isPending` 的含义需要精确理解：它表示「有一次过渡正在等待提交」，不是「数据正在加载」。过渡开始时为 `true`，新内容渲染完成并提交后变回 `false`。如果过渡里的更新被更高优先级的更新打断多次，`isPending` 会一直保持 `true` 直到最终提交。

它与 `Suspense` 的 `fallback` 是互补关系：`isPending` 适合做不遮挡内容的提示（顶部细进度条、输入框右侧的转圈），`fallback` 适合整块区域为空时的占位。

还有一个全局版本：

```tsx
import { startTransition } from 'react';

startTransition(() => {
  setRoute(nextRoute);
});
```

它和 Hook 版本的区别只有一处：拿不到 `isPending`。适合在组件外调用，比如路由库、状态库、事件总线里。两者标记的优先级完全一样。

React 18 有一个必须知道的限制：`startTransition` 的回调必须是同步的。写成 `async` 时，`await` 之后的 `setState` 已经脱离了过渡上下文，会以默认优先级执行。

```tsx
startTransition(async () => {
  const data = await fetchList(keyword);
  setList(data); // 这里不在过渡内，React 18 无法标记
});
```

正确写法是把异步请求放在过渡外面，拿到结果后再用一次同步的 `startTransition` 包住状态更新：

```tsx
const data = await fetchList(keyword);
startTransition(() => setList(data));
```

React 19 开始支持在 `async` 函数里使用过渡，`await` 之后的更新依然属于过渡，但 18 的项目必须按上面的写法拆开。

## useDeferredValue 的用法与语义

```tsx
import { useDeferredValue, useState } from 'react';

function SearchPage() {
  const [keyword, setKeyword] = useState('');
  const deferredKeyword = useDeferredValue(keyword);
  const stale = keyword !== deferredKeyword;

  return (
    <div>
      <input value={keyword} onChange={(e) => setKeyword(e.target.value)} />
      <div style={{ opacity: stale ? 0.4 : 1 }}>
        <HeavyList keyword={deferredKeyword} />
      </div>
    </div>
  );
}
```

`useDeferredValue` 接收一个值，返回它的延迟副本。首次渲染时两者相等；之后当原值变化，React 会先用旧副本渲染一次保证界面不阻塞，再在后台用新值渲染，完成后替换。

它不需要你拥有 `setState`，这是它与 `useTransition` 最本质的差别。典型场景是值来自 props：

```tsx
function ResultPanel({ keyword }: { keyword: string }) {
  const deferred = useDeferredValue(keyword);
  return <ExpensiveChart keyword={deferred} />;
}
```

父组件传下来的 `keyword` 变化时，`ResultPanel` 无法决定父组件怎么更新，但它可以决定自己用哪个值渲染昂贵部分。这种「降级发生在消费端」的能力是 `useTransition` 给不了的。

判断当前是否处于「旧值渲染中」，可以直接比较两个值：

```tsx
const isStale = keyword !== deferredKeyword;
```

这个布尔值的语义与 `isPending` 类似，都能用来做视觉提示。区别是 `isPending` 由 React 维护，`isStale` 由你自己比较得出。

React 18 的 `useDeferredValue` 只有一个参数。React 19 新增可选的第二个参数 `initialValue`，它是一个普通值而不是对象，用于首次渲染时直接给出一个初始副本；18 的项目只有一个参数，没有这一层可配。

## 边界与常见误用

第一，两者都不减少计算量。`filterAll(next)` 该跑多久还是跑多久，`useTransition` 只是让它晚一点跑、可以被插队。真正减少计算要靠 `useMemo` 缓存、虚拟列表、分页或服务端过滤。

第二，降级不等于防抖。防抖会取消中间请求，过渡不会。在过渡里发请求，每次击键依然会发一次，只是渲染顺序被调整了。搜索场景仍然需要防抖或 `AbortController` 取消旧请求。

第三，`useDeferredValue` 对下游组件是否重渲染没有强制力。如果 `HeavyList` 没有用 `React.memo` 包裹，父组件因为 `keyword` 变化重渲染时，它照样会重渲染一次，延迟副本带来的收益被抵消。正确用法是给昂贵组件加 `memo`，并且只把延迟值传给这个组件。

第四，不要在过渡里做同步的 DOM 操作。过渡渲染可能被中断并重新执行，渲染函数里的副作用会执行多次。副作用仍然要放在 `useEffect` 里。

第五，不要用过渡包裹「必须立刻生效」的更新。弹窗打开、按钮禁用态、表单错误提示，这些如果被降级，用户会觉得点击没反应。判断标准是「这次更新是否在用户的即时预期内」。

| 更新类型 | 是否适合过渡 | 原因 |
|---|---|---|
| 输入框的值 | 不适合 | 必须同步写回 DOM |
| 列表筛选结果 | 适合 | 可以稍后呈现 |
| 路由跳转 | 适合 | 新页面就绪前保留旧页面 |
| 弹窗开关 | 不适合 | 用户预期立即反馈 |
| 标签页切换 | 适合 | 配合 `Suspense` 避免闪烁 |
| 表单校验错误 | 不适合 | 影响用户下一步操作 |

## 与 Suspense、memo 的配合

三个 API 经常一起出现，各自的职责要分清。

`Suspense` 处理「数据还没到」，用 fallback 占位。`useTransition` 处理「这次更新可以等」，让等待期间不阻塞界面。`useDeferredValue` 处理「这个值可以慢一拍」，让昂贵渲染不拖累输入。

一个典型的详情页切换：

```tsx
function DetailSwitch() {
  const [id, setId] = useState('1');
  const [isPending, startTransition] = useTransition();

  const handleSelect = (next: string) => {
    startTransition(() => setId(next));
  };

  return (
    <div>
      <Tabs onChange={handleSelect} active={id} />
      <div style={{ opacity: isPending ? 0.6 : 1 }}>
        <Suspense fallback={<Skeleton />}>
          <Detail id={id} />
        </Suspense>
      </div>
    </div>
  );
}
```

`Detail` 内部通过抛 Promise 挂起。如果不用 `startTransition`，点击标签后整个面板立刻被 `Skeleton` 替换，内容闪一下；用了之后，React 先在后台渲染新的 `Detail`，挂起期间保留旧内容，就绪后再切换。`isPending` 用来把旧内容调淡，提示「正在换」。

`memo` 在这里不是可选项。只要列表组件没有 `memo`，父组件因输入变化的每次渲染都会让列表重渲染，延迟值只影响「用哪个值渲染」，不影响「是否渲染」。三者配合的正确姿势是：父组件持有输入状态，昂贵子组件 `memo` 包裹并只接收延迟值。

## API 速览

| API | 作用 | 关键行为 |
|---|---|---|
| `useTransition()` | 拿到 `isPending` 与 `startTransition` | 回调必须同步，受控输入不可放入 |
| `startTransition(fn)` | 全局标记过渡 | 无 `isPending`，可在组件外调用 |
| `useDeferredValue(value)` | 返回延迟副本 | 首次等于原值，后续后台追赶 |
| `isPending` | 过渡是否等待提交 | 不代表数据加载，只代表渲染未提交 |
| `value !== deferred` | 是否在用旧值渲染 | 手动推导的 stale 标记 |
| `React.memo` | 阻断无关重渲染 | 延迟值的收益依赖它才成立 |
| `Suspense` | 挂起占位 | 与过渡配合避免内容闪烁 |

## Demo 简单示例

一个两万条数据的筛选列表，输入框保持流畅，列表延迟更新，并给出明确的陈旧提示。

```tsx
import React, { memo, useDeferredValue, useMemo, useState, useTransition } from 'react';

const ALL = Array.from({ length: 20000 }, (_, i) => 'item-' + i);

const List = memo(function List({ keyword, tab }: { keyword: string; tab: string }) {
  const rows = useMemo(
    () => (tab === 'recent' ? ALL.slice(-2000) : ALL)
      .filter((item) => item.includes(keyword)).slice(0, 200),
    [keyword, tab]
  );
  return (
    <ul>
      {rows.map((row) => (
        <li key={row}>{row}</li>
      ))}
    </ul>
  );
});

export function DeferredSearch() {
  const [keyword, setKeyword] = useState('');
  const deferred = useDeferredValue(keyword);
  const stale = keyword !== deferred;

  const [tab, setTab] = useState('all');
  const [isPending, startTransition] = useTransition();

  return (
    <div>
      <input value={keyword} onChange={(e) => setKeyword(e.target.value)} />
      {stale && <span style={{ marginLeft: 8, color: '#888' }}>结果更新中</span>}

      <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        <button onClick={() => startTransition(() => setTab('all'))}>全部</button>
        <button onClick={() => startTransition(() => setTab('recent'))}>最近</button>
        {isPending && <span>切换中</span>}
      </div>

      <List keyword={deferred} tab={tab} />
    </div>
  );
}
```

标签状态传进 `List` 参与过滤，`startTransition` 只负责把这次切换标记为低优先级，列表按当前标签给出结果。输入时输入框立刻响应，列表用延迟值渲染，右上角显示「结果更新中」。把 `useDeferredValue` 去掉，直接传 `keyword`，输入就会明显卡顿，因为每次击键都要同步过滤两万条。把 `memo` 去掉，延迟值的效果会打折，因为父组件重渲染仍然会带着列表一起重渲染。

## 项目难点与解决方案

### 难点一：加了 useTransition，输入框反而更卡

**现状**：搜索页把输入和列表更新都放进了 `startTransition`，期望整体变流畅，结果输入框出现明显延迟，快速输入时字符会丢。

**原因**：受控输入的值由状态驱动，状态更新被标记为低优先级后，React 无法保证在浏览器绘制前把新值写回 DOM。输入框的显示滞后于按键，多个击键的更新还可能被合并，用户看到的就是丢字。

**解法**：把输入框的 `setState` 留在过渡外，只把列表更新放进去。判断标准是「这次更新是否直接决定用户正在操作的控件的显示」，是就不能降级。

### 难点二：isPending 一直是 true，加载提示永远不消失

**现状**：切换标签页时顶部进度条一直转，即使内容已经显示出来也不停，用户以为还在加载。

**原因**：过渡的更新里包含了一个每次都返回新引用的值，导致本次过渡永远无法提交完成，`isPending` 反复被置为 `true`。另一处原因是把 `isPending` 当成了「请求中」的标记，而请求发生在过渡之外，两者根本不同步。

**解法**：检查过渡内更新的值是否稳定，避免在渲染里创建新对象、新数组传给过渡更新的状态。加载提示改用请求状态单独维护，`isPending` 只用于「渲染尚未提交」这个语义。

### 难点三：useDeferredValue 用了但列表还是卡，Profiler 显示耗时没变

**现状**：把关键字换成延迟值后，输入确实流畅了一点，但列表渲染耗时没变，滚动时依然掉帧。

**原因**：延迟值只调整了渲染优先级，没有减少计算量。列表每次仍然过滤两万条并渲染两百个节点，这部分开销原封不动。输入流畅是因为紧急更新能插队，滚动掉帧是因为列表本身的渲染成本太高。

**解法**：先用 `useMemo` 把过滤结果按关键字缓存，再用窗口化只渲染可视区节点，把单次渲染成本降下来；延迟值只作为辅助手段保留。优化的顺序应该是先降成本、再调优先级，反过来做只能改善输入响应，救不了渲染本身的开销。

## 面试考点精讲

### 题目1：useTransition 的作用是什么，isPending 到底表示什么？

**【标准答案】**
> 它把一次状态更新标记为可中断的低优先级过渡，让紧急更新先完成；`isPending` 表示这次过渡尚未提交，不表示数据正在请求。

① **标记优先级**：`startTransition` 的回调里调用的 `setState` 会进入过渡 lane，优先级低于点击、输入这类离散事件。渲染过程中如果出现紧急更新，React 会中断当前渲染先处理紧急的，再回来继续，这就是「不阻塞输入」的来源。

② **isPending 的语义**：从过渡开始为 `true`，直到新内容渲染完成并提交才变回 `false`。它描述的是「渲染是否已提交」，与网络请求无关。把请求状态混进这个布尔值，会出现内容已显示但提示还在转的现象。

③ **回调必须同步**：React 18 里 `async` 函数中 `await` 之后的 `setState` 已经脱离过渡上下文，会按默认优先级执行。要在异步之后降级，必须拿到结果后再包一次同步的 `startTransition`。React 19 才支持 `async` 过渡。

④ **代价与限制**：过渡不减少计算量，只调整顺序，所以昂贵渲染仍然需要 `useMemo`、虚拟列表这些手段配合。受控输入的值不能放进过渡，否则状态更新滞后于按键，输入框会丢字。取舍很清楚：能等的内容才降级，用户正在操作的控件必须保持同步。

**【场景延伸】**
- 面试官问全局 `startTransition` 和 Hook 版本有什么区别。答：标记的优先级一样，区别只在能否拿到 `isPending`，组件外（路由库、状态库）只能用全局版本。
- 面试官问过渡里的更新会被丢弃吗。答：不会，低优先级只影响顺序，最终一定会提交，除非被新的过渡取代。
- 面试官问标签页切换为什么要用过渡。答：配合 `Suspense` 时，过渡能让旧内容保留到新内容就绪，避免 fallback 闪烁。

**【追问】**
- 为什么 `isPending` 会一直是 `true`？答：过渡里的更新反复产生新引用导致无法提交，或者过渡被更高优先级更新持续打断。
- 过渡能包裹多个 `setState` 吗？答：能，一次 `startTransition` 里的所有更新算同一批过渡。

**【易错】** 把 `isPending` 当成「接口请求中」，用它控制 loading 遮罩，结果请求结束了提示还在。

### 题目2：useTransition 和 useDeferredValue 有什么区别，什么场景用哪个？

**【标准答案】**
> 前者降级一次更新、需要能拿到 `setState`、能给出 `isPending`；后者降级一个值、值可以来自 props、没有 pending 状态。

① **入口不同**：`useTransition` 包裹的是「动作」，你主动调用 `startTransition` 把一批 `setState` 标成低优先级；`useDeferredValue` 包裹的是「数据」，你把手上的值交给它，拿回一个延迟副本，用副本渲染昂贵部分。

② **前提不同**：前者要求你拥有这次更新的控制权，也就是能调用对应的 `setState`。子组件收到父组件传下来的 `keyword` 时无法决定父组件怎么更新，只能用后者在自己的渲染里降级。

③ **能力不同**：前者提供 `isPending`，可以直接驱动加载提示；后者需要自己比较 `value !== deferred` 推导陈旧状态，多一行代码但语义一样清晰。

④ **选型判据**：能改 `setState` 且只需要降级某次交互的结果，用 `useTransition`；拿到的是外部传入的值、或者只想让某个子树慢一拍，用 `useDeferredValue`。两者都不减少计算量，都不能用于受控输入的值本身，都需要配合 `memo` 才能让下游真正跳过重渲染，这三点是共同的边界。

**【场景延伸】**
- 面试官问能不能两个一起用。答：可以但通常没必要，它们解决同一类问题，同时用只会让优先级关系更难推理。
- 面试官问 `useDeferredValue` 会触发额外请求吗。答：不会，它只影响渲染用的值，请求逻辑如果写在 `useEffect` 里监听原值，仍然每次变化都发。
- 面试官问延迟值在首次渲染时的行为。答：等于原值，从第二次更新开始才会落后，所以首屏不会被拖慢。

**【追问】**
- 延迟值能让子组件不重渲染吗？答：只有子组件被 `memo` 包裹且只依赖延迟值时才成立，否则父组件渲染照样带它一起渲染。
- 为什么两者都不算性能优化？答：它们不降低总计算量，只调整任务顺序，真正的优化要减少渲染或计算本身。

**【易错】** 把 `useDeferredValue` 当防抖用，以为它会减少请求次数，实际上请求次数完全没变。

### 题目3：为什么受控输入不能放进 transition，异步请求后的 setState 为什么也不在过渡内？

**【标准答案】**
> 过渡的本质是「可以延后提交」，而受控输入要求「必须在绘制前提交」，两者语义冲突；异步之后的更新已经脱离 `startTransition` 的同步调用栈，标记不到。

① **受控输入的同步要求**：输入框显示什么由 `value` 决定，用户按键后浏览器已经写入 DOM，React 必须在同一帧内用状态值覆盖它。状态更新被降级后，覆盖被推迟，输入框显示滞后于按键，快速输入时还会因为合并而丢字符。

② **过渡的可中断性**：过渡渲染可能被打断并重新开始，任何依赖「这次渲染一定完成」的假设都不成立。输入框属于强同步语义，不能被中断重来，所以官方明确不允许把受控输入的值更新放进过渡。

③ **异步的上下文丢失**：`startTransition` 靠同步执行回调时设置的全局标记来识别哪些更新属于过渡。`await` 之后代码在微任务里继续执行，标记早已复位，此时调用的 `setState` 会被当作普通更新。React 18 因此要求先拿结果、再包一次同步的 `startTransition`。

④ **正确的拆分方式**：把「用户正在操作的控件」留在同步路径，把「结果呈现」放进过渡；异步场景下请求发起不需要过渡，请求完成后的状态更新需要。这样既有即时反馈，又能让重渲染不阻塞交互，代价是代码里要维护两条更新路径，需要注释清楚哪条是紧急的。

**【场景延伸】**
- 面试官问输入框加列表该怎么拆。答：`setKeyword` 同步，列表数据用 `startTransition` 或把关键字交给 `useDeferredValue` 后再渲染。
- 面试官问 React 19 还需要手动拆吗。答：`async` 过渡已经支持，`await` 之后的更新仍在过渡内，但受控输入的限制没有变。
- 面试官问弹窗打开能不能放进过渡。答：不建议，用户预期点击立刻有反馈，降级会让操作显得没响应。

**【追问】**
- 在过渡里调用 `flushSync` 会怎样？答：会强制同步提交，破坏过渡语义，React 会给出警告，不应混用。
- 过渡里抛出的错误由谁接？答：仍然是错误边界，过渡只改变优先级，不改变错误传播路径。

**【易错】** 写 `startTransition(async () => { await fetch(); setState(); })`，以为整段都在过渡内，实际只有 `await` 之前的部分生效。

## 参考文档

- [React 官方文档：useTransition](https://react.dev/reference/react/useTransition)
- [React 官方文档：useDeferredValue](https://react.dev/reference/react/useDeferredValue)
- [React 官方文档：startTransition](https://react.dev/reference/react/startTransition)
- [React 官方文档：Suspense](https://react.dev/reference/react/Suspense)
- [React 18 发布说明：并发渲染](https://react.dev/blog/2022/03/29/react-v18)
- [React 源码：ReactStartTransition.js](https://github.com/facebook/react/blob/main/packages/react/src/ReactStartTransition.js)
- [React 源码：ReactFiberHooks.js](https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberHooks.js)

## 总结

`useTransition` 与 `useDeferredValue` 是同一个优先级机制的两个入口。前者降级一次更新，需要能拿到 `setState`，能给出 `isPending`；后者降级一个值，值的来源可以是 props，需要自己比较陈旧状态。

两者都不减少计算，只改变提交顺序。真正让页面变快仍然要靠 `useMemo`、虚拟列表、分页这些手段，它们负责的是「别让紧急交互排在昂贵渲染后面」。

边界只有两条：受控输入的值必须同步，异步请求后的更新要重新包一次 `startTransition`。记住这两条，就不会出现「加了过渡反而更卡」的反效果。

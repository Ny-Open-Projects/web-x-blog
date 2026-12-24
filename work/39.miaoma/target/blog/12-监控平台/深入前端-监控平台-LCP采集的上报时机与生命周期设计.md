# 深入前端: 监控平台-LCP采集的上报时机与生命周期设计

> 读 `browser-utils` 里 `bindReporter.ts` 与 `getVisibilityWatcher.ts` 的真实实现：为什么指标不能「算出来就报」、`delta` 与 `prevValue` 在解决什么问题、`firstHiddenTime` 为什么是判定指标有效性的基准，以及 `onLCP` 里那串 `whenIdle`、`runOnce`、`doubleRAF` 各自在防什么。

## 纲要

- 问题背景：指标值为什么会「越报越大」
- 架构位置：metrics 层在 SDK 中的坐标
- `bindReporter` 逐行走读
  - 闭包里的 `prevValue` 与 `delta`
  - `forceReport` 与 `reportAllChanges` 的语义差异
  - `getRating` 的阈值判定
- `getVisibilityWatcher`：为什么需要一个「首次隐藏时间」
  - `initHiddenTime` 对预渲染的特殊处理
  - `visibilitychange` 与 `prerenderingchange` 的时间戳差异
  - bfcache 恢复后的重置
- `onLCP` 的完整生命周期
  - `entry.startTime < firstHiddenTime` 的有效性过滤
  - `stopListening` 的两个触发源与 bfcache 的独立路径
  - bfcache 恢复时的二次上报
- 设计思路：三个看似多余的包装
- API 速览
- Demo 简单示例
- 项目难点与解决方案
- 面试考点精讲
- 验证与边界
- 参考文档
- 总结

## 问题背景：指标值为什么会「越报越大」

Web Vitals 类指标有个反直觉的性质：**它们在页面生命周期内会持续变化**。

LCP 是「最大内容元素完成渲染的时间」。页面加载过程中，一张更大的图渲染出来，LCP 候选就会更新，值变大。CLS 是累积值，每次布局偏移都往上加。INP 取交互延迟的高分位，新的慢交互会把值顶高。

如果采集端「每次拿到候选值就上报」，后端收到的是一串递增的数字。哪一个是这个页面的真实指标？无法判断。

结论很明确：指标必须有「定稿」的概念。定稿时机由两部分决定：什么时候该停（停止观察），以及定了稿怎么只报一次增量。

这两件事分别落在 `onLCP` 的 `stopListening` 和 `bindReporter` 的 `delta` 机制上。

## 架构位置：metrics 层在 SDK 中的坐标

```mermaid
flowchart TB
    subgraph browser-utils/metrics
        A[onLCP / onCLS / onINP] --> B[observe 性能条目]
        A --> C[bindReporter 上报器]
        A --> D[getVisibilityWatcher 可见性]
        C --> E[callback 交给上层]
    end
    subgraph browser
        F[client 入口]
        G[transport 传输]
    end
    E --> F
    F --> G
    G --> H[服务端 Kafka]
```

三层的职责：

- **指标层**（`metrics/on*.ts`）：只负责「算出一个可信的数值」，通过 callback 交出去。它不知道数据要发到哪。
- **客户端层**（`browser/`）：组装 integration，把指标、错误、tracing 汇到一起，交给 transport。
- **传输层**：负责批量、重试、采样。

这种分层让指标模块可以独立测试，也让 `browser` 换传输实现时不用动指标计算。`bindReporter` 是「指标层到客户端层」的唯一出口，所以它的语义设计直接决定了整条链路的数据质量。

## `bindReporter` 逐行走读

源码路径：`code/monitor-platform/packages/browser-utils/src/metrics/lib/bindReporter.ts`

```typescript
export const bindReporter = <MetricName extends MetricType['name']>(
    callback: (metric: Extract<MetricType, { name: MetricName }>) => void,
    metric: Extract<MetricType, { name: MetricName }>,
    thresholds: MetricRatingThresholds,
    reportAllChanges?: boolean
) => {
    let prevValue: number
    let delta: number
    return (forceReport?: boolean) => {
        if (metric.value >= 0) {
            if (forceReport || reportAllChanges) {
                delta = metric.value - (prevValue || 0)

                if (delta || prevValue === undefined) {
                    prevValue = metric.value
                    metric.delta = delta
                    metric.rating = getRating(metric.value, thresholds)
                    callback(metric)
                }
            }
        }
    }
}
```

### 闭包里的 `prevValue` 与 `delta`

`prevValue` 与 `delta` 定义在返回函数外部，构成一个闭包。每次调用上报器时，它们保留上一次的值。这一点是这个模块能正常工作的前提：如果放在函数内部，每次调用都重置，`delta` 永远是全量值。

`delta = metric.value - (prevValue || 0)` 计算出「自上次上报以来增长了多少」。后端拿到一串 `delta` 累加，能得到最终值；而每次都报全量值的话，累加会重复计数。

`prevValue || 0` 这个写法有个边界：`prevValue` 为 `0` 时会被当成假值，等价于「没有上一次」。这在逻辑上是对的，因为指标值为 0 时 `delta` 也是 0，本来就不该上报。

### `forceReport` 与 `reportAllChanges` 的语义差异

两个开关看着像，作用完全不同：

- `reportAllChanges: true` 是**配置项**，表示「每次候选值变化都上报」。用于调试与实验室环境，能画出指标的完整变化曲线。
- `forceReport: true` 是**调用参数**，表示「这次无论如何都要上报」。用于生命周期终点（页面隐藏、bfcache 恢复）做最后一次定稿。

源码里的第三个条件 `delta || prevValue === undefined` 是这两个开关之外的兜底：

- `delta` 为 0 时通常跳过，避免重复上报同一个值。
- 但 `prevValue === undefined`（还没报过任何值）时，即使 `delta` 为 0 也要报。这对应源码注释里提到的那条 issue：文档在指标值为 0 时就变为隐藏，如果不做这个兜底，这个页面就永远不会产生数据，后端统计的分母会少掉一批「加载极快」的样本。

这个细节是理解「指标数据为什么总是偏慢」的关键：如果漏掉这个兜底，快速加载的样本系统性缺失，剩下的都是慢样本，P75 会被高估。

### `getRating` 的阈值判定

```typescript
const getRating = (value: number, thresholds: MetricRatingThresholds): MetricType['rating'] => {
    if (value > thresholds[1]) return 'poor'
    if (value > thresholds[0]) return 'needs-improvement'
    return 'good'
}
```

`LCPThresholds` 定义为 `[2500, 4000]`。判定用的是严格大于，所以 `value === 2500` 落在 `good`，`value === 2501` 才算 `needs-improvement`。这个边界与官方文档的区间定义一致（`good` 是 `<= 2500`）。

评级在客户端算而不是在服务端算，好处是后端可以按原始值重算（阈值会随标准更新），也避免了「上报时用旧阈值、分析时用新阈值」的不一致。

## `getVisibilityWatcher`：为什么需要一个「首次隐藏时间」

源码路径：`code/monitor-platform/packages/browser-utils/src/metrics/lib/getVisibilityWatcher.ts`

### `initHiddenTime` 对预渲染的特殊处理

```typescript
const initHiddenTime = () => {
    return document.visibilityState === 'hidden' && !document.prerendering ? 0 : Infinity
}
```

三种情况的语义：

- 页面加载时就是隐藏的（后台标签页打开）→ 返回 `0`，表示「从一开始就不可见」，这个页面不该产生任何性能样本。
- 页面处于预渲染状态 → 返回 `Infinity`。因为预渲染期间 `visibilityState` 也是 `hidden`，但页面实际上还没被用户看到，不能按「后台打开」处理。
- 页面正常可见 → 返回 `Infinity`，等后续的可见性变化事件来填真实时间。

`Infinity` 的作用是让「首次隐藏时间」这个基准暂时无效。所有 `entry.startTime < firstHiddenTime` 的判断都会成立，指标正常采集。

### 两种事件的时间戳差异

```typescript
firstHiddenTime = event.type === 'visibilitychange' ? event.timeStamp : 0
```

- `visibilitychange` 事件的时间戳就是页面真正首次隐藏的时刻，直接用。
- `prerenderingchange` 事件的触发说明预渲染结束，但 `visibilityState` 仍是 `hidden`，意味着这个标签页在后台被激活。此时页面「从加载起就不可见」，用 `0`。

这个分支如果不区分，预渲染页面的指标会被算进去，而那些页面的加载时间包含预渲染耗时，会严重拉高 P75。

### bfcache 恢复后的重置

```typescript
onBFCacheRestore(() => {
    setTimeout(() => {
        firstHiddenTime = initHiddenTime()
        addChangeListeners()
    }, 0)
})
```

从 bfcache 恢复时，页面不是重新加载，而是从内存中恢复。此时 `firstHiddenTime` 需要重置为新一轮的可见性起点，同时重新挂监听。

用 `setTimeout(..., 0)` 把重置推到下一个任务，原因是浏览器在 bfcache 恢复的瞬间 `visibilityState` 可能还是 `hidden`，同步读会拿到错误值。源码注释里引了 Chromium 的 issue，这是针对具体浏览器行为的绕行。

## `onLCP` 的完整生命周期

源码路径：`code/monitor-platform/packages/browser-utils/src/metrics/onLCP.ts`

### 有效性过滤

```typescript
entries.forEach(entry => {
    if (entry.startTime < visibilityWatcher.firstHiddenTime) {
        metric.value = Math.max(entry.startTime - getActivationStart(), 0)
        metric.entries = [entry]
        report()
    }
})
```

两处判断：

- `entry.startTime < firstHiddenTime`：只统计「页面可见期间」发生的 LCP。用户切走之后才渲染出的大图不应该计入。
- `Math.max(entry.startTime - getActivationStart(), 0)`：预渲染页面要减去激活时间，得到「用户真正看到之后多久完成渲染」。减去之后可能为负（元素在激活前就渲染完了），所以下界夹到 0。

### `stopListening` 的两个触发源与 bfcache 的独立路径

```typescript
const stopListening = runOnce(() => {
    if (!reportedMetricIDs[metric.id]) {
        handleEntries(po!.takeRecords() as LCPMetric['entries'])
        po!.disconnect()
        reportedMetricIDs[metric.id] = true
        report(true)
    }
})
```

`runOnce` 保证只执行一次，因为下面两个源都可能触发它：

- **用户输入**。`keydown` / `click` 之后 LCP 不再变化（用户已经开始交互，最大内容元素的意义消失）。
- **页面隐藏**。`onHidden(stopListening)`，页面切走时定稿。

bfcache 恢复走的是另一条路径，不在这个 `runOnce` 里：它新建 metric、重建 reporter，在 `doubleRAF` 里 `report(true)`，全程不调 `stopListening`。所以 `stopListening` 的触发源只有上面两个，bfcache 是另起一条的定稿路径。

`takeRecords()` 是先取出观察器队列里还没派发的条目再 `disconnect()`。直接 `disconnect` 会丢掉最后一批已记录但未回调的条目，导致指标值偏小。

`reportedMetricIDs[metric.id]` 是一个模块级的去重表，防止同一份指标在多个 integration 实例中被重复上报。

输入事件的监听外面包了一层 `whenIdle`：

```typescript
['keydown', 'click'].forEach(type => {
    addEventListener(type, () => whenIdle(stopListening), true)
})
```

### bfcache 恢复时的二次上报

```typescript
onBFCacheRestore(event => {
    metric = initMetric('LCP')
    report = bindReporter(onReport, metric, LCPThresholds, opts!.reportAllChanges)

    doubleRAF(() => {
        metric.value = performance.now() - event.timeStamp
        reportedMetricIDs[metric.id] = true
        report(true)
    })
})
```

恢复后的 LCP 不再是「元素渲染时间」，而是「从恢复到页面可用的时间」，用 `performance.now() - event.timeStamp` 估算。`doubleRAF` 等两帧是为了确保恢复后的首次渲染已完成，此时读到的 `performance.now()` 才包含完整耗时。

## 设计思路：三个看似多余的包装

**为什么 `whenIdle` 包一层。** 输入回调里做重活会拖长事件处理时间，反而恶化 INP。源码注释引了 `GoogleChrome/web-vitals#383`：在 `keydown`/`click` 处理器里直接跑 `stopListening`，会把这段耗时算进交互延迟。包一层延后到空闲时执行，避免测量行为污染被测指标。

**为什么要 `runOnce`。** 上面两个触发源可能在短时间内连续发生（用户点击后立刻切走）。没有 `runOnce` 会重复上报，`delta` 机制虽然会算出 0 而跳过，但 `takeRecords` 与 `disconnect` 会被调用多次，第二次 `disconnect` 后的 `takeRecords` 返回空数组，逻辑上不干净。

**为什么要 `reportedMetricIDs` 而不是靠闭包。** 一个页面可能初始化多个 SDK 实例（比如微前端多个子应用各自引入）。闭包只能保证单实例内去重，模块级表才能跨实例去重。

## API 速览

| 函数 / 常量 | 文件 | 签名 | 作用 | 关键细节 |
|---|---|---|---|---|
| `bindReporter` | `lib/bindReporter.ts` | `(callback, metric, thresholds, reportAllChanges?) => (forceReport?) => void` | 生成上报器 | 闭包持有 `prevValue` |
| `getVisibilityWatcher` | `lib/getVisibilityWatcher.ts` | `() => { firstHiddenTime }` | 提供可见性基准 | 单例，首次调用时初始化 |
| `onLCP` | `onLCP.ts` | `(onReport, opts?) => void` | 采集 LCP | 内部 `whenActivated` 包裹 |
| `LCPThresholds` | `onLCP.ts` | `[number, number]` | 评级阈值 | `[2500, 4000]`，严格大于判定 |
| `getRating` | `lib/bindReporter.ts` | `(value, thresholds) => rating` | 计算评级 | 三档：good / needs-improvement / poor |
| `whenIdle` | `lib/whenIdle.ts` | `(cb) => void` | 空闲执行 | 避免污染 INP |
| `runOnce` | `lib/runOnce.ts` | `(cb) => cb` | 只执行一次 | 包装后返回值语义不变 |
| `doubleRAF` | `lib/doubleRAF.ts` | `(cb) => void` | 双帧后执行 | 确保渲染完成 |
| `onBFCacheRestore` | `lib/bfcache.ts` | `(cb) => void` | bfcache 恢复回调 | 需重置指标 |
| `getActivationStart` | `lib/getActivationStart.ts` | `() => number` | 预渲染激活时间 | 用于修正 LCP |

## Demo 简单示例

一个最小可跑的 LCP 采集器，复现核心的上报时机逻辑：

```typescript
type Metric = { name: 'LCP'; value: number; delta: number; rating: string; id: string };

function createLcpCollector(onReport: (m: Metric) => void, reportAllChanges = false) {
  const metric: Metric = { name: 'LCP', value: -1, delta: 0, rating: 'good', id: crypto.randomUUID() };
  let prevValue: number | undefined;
  let stopped = false;

  const rating = (v: number) => (v > 4000 ? 'poor' : v > 2500 ? 'needs-improvement' : 'good');

  const report = (force = false) => {
    if (metric.value < 0) return;
    if (!force && !reportAllChanges) return;

    const delta = metric.value - (prevValue ?? 0);
    if (delta === 0 && prevValue !== undefined) return;   // 无变化不报

    prevValue = metric.value;
    metric.delta = delta;
    metric.rating = rating(metric.value);
    onReport({ ...metric });
  };

  const po = new PerformanceObserver((list) => {
    const last = list.getEntries().at(-1);
    if (!last) return;
    metric.value = last.startTime;
    report();
  });
  po.observe({ type: 'largest-contentful-paint', buffered: true });

  const stop = () => {
    if (stopped) return;
    stopped = true;
    const rest = po.takeRecords();
    const last = rest.at(-1);
    if (last) metric.value = last.startTime;
    po.disconnect();
    report(true);
  };

  addEventListener('keydown', stop, { once: true, capture: true });
  addEventListener('click', stop, { once: true, capture: true });
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stop();
  });

  return { stop };
}
```

`report(true)` 在 `stop` 里强制上报，这就是定稿动作。`prevValue !== undefined` 的判断对应源码里的「首次即使 delta 为 0 也报」的补集：这里是「非首次且无变化则跳过」。

## 项目难点与解决方案

**难点：不同页面的 LCP 数据波动极大，无法对比。**

常见原因是把「后台标签页打开」的样本算进去了。这类页面的 LCP 包含了大量不可见期间的渲染，数值失真。检查 `firstHiddenTime` 的初始化是否覆盖了「加载时即隐藏」的情况。

**难点：指标重复上报，后端累加后数值翻倍。**

两个来源：多个 SDK 实例各自采集，或者 `stopListening` 没有去重。用模块级的 `reportedMetricIDs` 表，并按 `metric.id` 去重。

**难点：bfcache 恢复后指标丢失。**

恢复时不触发新的 `PerformanceObserver` 条目，必须监听 `pageshow` 的 `persisted` 标志单独重算。这块逻辑独立于常规采集路径，容易漏。

**难点：`takeRecords` 没用，最后一批数据丢失。**

`disconnect()` 之后再调 `takeRecords()` 返回空。顺序必须是先 `takeRecords` 再 `disconnect`，源码里就是这个顺序。

## 面试考点精讲

### 题目1：LCP 为什么不能拿到值就上报

**【标准答案】**
> 因为 LCP 在页面生命周期里会持续变大。后面渲染出更大的内容元素就会刷新候选值，拿到就报会让后端收到一串递增的数字，无法判断哪个才是这个页面的真实指标。

① **指标性质**：LCP 是最大内容元素完成渲染的时间。首屏一张小图 800 毫秒渲染完是候选，随后一张大图 1.6 秒渲染完又把候选顶掉，值从 800 变成 1600。CLS 与 INP 同理，一个是累加、一个是高分位，都会随页面使用上升。

② **定稿概念**：指标必须有明确的终点。`stopListening` 就是定稿动作，它用 `runOnce` 包住，内部先 `po.takeRecords()` 补收队列里的条目，再 `po.disconnect()` 停止观察，最后 `report(true)` 强制上报。

③ **两个触发源**：用户输入（`keydown` 与 `click` 监听）、页面隐藏（`onHidden`），两者共用 `stopListening` 的 `runOnce`；bfcache 恢复另走一条独立路径，不经过 `stopListening`。之所以用户一交互就定稿，是因为交互开始后最大内容元素的意义已经消失，后续的渲染不再代表加载体验。

④ **代价**：定稿依赖生命周期事件，页面被强杀时最后一次可能丢。之所以接受它，是因为实时上报的代价更大：数据量翻几倍，且后端无法区分「过程中值」与「最终值」，聚合出来的分位数完全不可用。

**【机制串联】**
`largest-contentful-paint` 条目到达 → 过滤 `entry.startTime < firstHiddenTime` → `metric.value = Math.max(entry.startTime - getActivationStart(), 0)` 更新候选 → 触发 `stopListening` → `takeRecords` 补收 → `disconnect` → `report(true)` 定稿。

**【场景延伸】**
- 页面加载完用户一直不交互也不切走。答：LCP 会一直处于待定状态，直到隐藏才定稿，长停留页面的数据要等隐藏事件才有。
- 用 `reportAllChanges: true` 调试。答：能看到候选值的完整变化曲线，但这条曲线不能直接当生产数据用。

**【追问】**
- 为什么定稿要强制上报。答：普通上报会被 `delta` 为 0 的判断挡掉，定稿时必须无视变化直接送出最终值。
- 两个触发源会不会同时触发。答：会，用户点完立刻切走就是两个同时到达，`runOnce` 保证只执行一次收尾。

**【易错】** 以为 LCP 只有一个值。它是随时间变化的候选序列，只有定稿那一刻的值才算数。

### 题目2：`bindReporter` 里的 `delta` 是干什么的

**【标准答案】**
> `delta` 是自上次上报以来的增量，后端把一串 `delta` 累加就得到最终值。每次都报全量会让累加重复计数，报增量才能既保留过程又不失真。

① **闭包持有状态**：`prevValue` 与 `delta` 定义在返回函数外面，所以跨调用保留。这是整个机制成立的前提，挪进函数内部每次都会重置，`delta` 就退化成全量值。

② **计算方式**：`delta = metric.value - (prevValue || 0)`。`prevValue || 0` 这个写法利用了 `0` 为假值，等价于「没有上一次就当从零开始」。指标值为 0 时 `delta` 也是 0，本来就该跳过。

③ **首次必报的兜底**：第三个条件 `delta || prevValue === undefined`。`delta` 为 0 通常跳过，但首次上报即使 `delta` 为 0 也要报。原因是加载极快的页面指标值就是 0，如果此时跳过，这类样本永远不产生数据，后端分母少掉一批最快样本，P75 会被系统性高估。

④ **两个开关的分工**：`reportAllChanges` 是配置项，每次候选值变化都报，用于调试；`forceReport` 是调用参数，本次无论如何都报，用于生命周期终点。之所以要分开，是因为调试需求与定稿需求的出现时机完全不同，混成一个开关会让生产环境的数据量失控。

**【机制串联】**
候选值更新 → 调 `report()` → 判断 `metric.value >= 0` → 判断 `forceReport` 或 `reportAllChanges` → 算 `delta` → 判断 `delta` 非零或首次 → 更新 `prevValue`、写 `metric.delta` 与 `metric.rating` → 交给 callback。

**【场景延伸】**
- 后端只存最终值不累加。答：那要在定稿时全量报一次，`delta` 只是过程量，累加逻辑必须与上报口径配对。
- 同一页面两个 SDK 实例。答：两个 reporter 各有自己的闭包，`delta` 会互相独立，重复上报要靠模块级 `reportedMetricIDs` 去重。

**【追问】**
- `reportAllChanges` 打开后 `delta` 还有意义吗。答：有，它仍然记录每段增量，后端可以按增量拼曲线，也能校验有没有断层。
- `prevValue` 为什么声明成 `let` 而不给初值。答：要区分「从未上报」与「上报过 0」，`undefined` 是第三种状态。

**【易错】** 把 `delta` 当成最终指标值。它是增量，最终值要靠累加或看最后一次全量。

### 题目3：`firstHiddenTime` 解决什么问题

**【标准答案】**
> 它标记页面首次不可见的时刻，是所有指标的有效性基准。只有 `entry.startTime` 小于它的条目才算数，因为用户看不到页面时产生的渲染不该计入体验。

① **过滤作用**：`onLCP` 里 `if (entry.startTime < visibilityWatcher.firstHiddenTime)` 才处理。用户切走之后才渲染出的大图不计入，否则一个挂着不管的标签页会攒出一堆无意义的慢样本。

② **初始化三种情形**：`initHiddenTime` 返回 `document.visibilityState === 'hidden' && !document.prerendering ? 0 : Infinity`。后台标签页打开返回 0，表示从一开始就不可见，这个页面不该产生样本；预渲染状态返回 `Infinity`；正常可见也返回 `Infinity`，等真实隐藏事件来填。

③ **`Infinity` 的含义**：基准暂时无效，所有时间戳都小于它，采集正常进行。等 `visibilitychange` 触发时写入真实时间 `event.timeStamp`，从那一刻起开始过滤。

④ **预渲染的特殊分支**：`prerenderingchange` 触发时说明预渲染结束但标签页仍在后台，此时写 0 而不是 `event.timeStamp`。之所以要区分两种事件，是因为预渲染期间的 `visibilityState` 也是 `hidden`，不区分就会把预渲染耗时算进加载时间，把 P75 严重拉高。

**【机制串联】**
模块初始化 → `getVisibilityWatcher` 单例调 `initHiddenTime` 定初值 → 监听 `visibilitychange` 与 `prerenderingchange` → 首次隐藏时写入 `firstHiddenTime` → 之后每条性能条目都与之比较 → 小于才进入指标计算。

**【场景延伸】**
- 页面全程没有隐藏过。答：`firstHiddenTime` 保持 `Infinity`，所有条目都通过，数据完整。
- bfcache 恢复后统计错乱。答：需要重置，`onBFCacheRestore` 里用 `setTimeout(..., 0)` 推迟到下一个任务再调 `initHiddenTime` 并重挂监听。

**【追问】**
- 为什么 bfcache 的重置要延后一个任务。答：恢复瞬间 `visibilityState` 可能还是 `hidden`，同步读会拿到错误值。
- 预渲染页面的 LCP 为什么要减 `getActivationStart()`。答：要算的是用户真正看到之后多久渲染完，预渲染那段不能算进加载耗时。

**【易错】** 把 `firstHiddenTime` 说成「页面卸载时间」。它是首次进入隐藏的时刻，隐藏后页面还在，还能恢复。

### 题目4：为什么 `stopListening` 要包在 `whenIdle` 里

**【标准答案】**
> 因为 `stopListening` 里有 `takeRecords` 与 `disconnect` 这类同步开销。直接在 `keydown` 与 `click` 的处理器里跑，这段耗时会被算进交互延迟，把本来要测的 INP 自己搞坏。

① **反身性问题**：监控代码本身也是页面代码，它占用主线程的时间会被同一套指标测到。在输入处理器里做重活，等于自己给自己制造卡顿，测出来的交互延迟包含测量成本。

② **具体实现**：监听写成 `['keydown', 'click'].forEach(type => addEventListener(type, () => whenIdle(stopListening), true))`。回调里只做一件事，把 `stopListening` 推到空闲时段执行，不阻塞输入处理。

③ **一致性**：`observe` 的回调里也不做重活，`onLCP` 的 `handleEntries` 本身只有判断与赋值。测量行为要尽量轻，这条纪律在整条采集链路上是一致的。

④ **代价**：推到空闲意味着定稿可能晚一点。之所以可以接受，是因为 LCP 值在用户交互那一刻已经确定，晚报几十毫秒不影响数值，而早报会污染另一个指标。

**【机制串联】**
用户按下按键 → 捕获阶段监听触发 → 回调只调 `whenIdle(stopListening)` → 当前任务让出 → 浏览器空闲 → `runOnce` 包裹的 `stopListening` 执行 → `takeRecords` 补收、`disconnect`、`report(true)`。

**【场景延伸】**
- 页面一直很忙，没有空闲时段。答：`whenIdle` 本身没有超时参数，它把回调同时交给 `requestIdleCallback` 与 `onHidden` 竞速，真挤不出空闲就直接被隐藏事件抢先执行，所以不会无限推迟；不支持 `requestIdleCallback` 的环境退回 `setTimeout`，这属于替代实现，不是超时兜底。
- 在 `PerformanceObserver` 回调里做复杂归因。答：同样会污染后续测量，归因应当延后或放到上报之后异步做。

**【追问】**
- `requestIdleCallback` 在哪些场景不可靠。答：后台标签页会被节流甚至不触发，Safari 支持也较晚，所以 `whenIdle` 要有 `setTimeout` 兜底。
- 为什么监听要用捕获阶段。答：抢在业务处理器之前拿到事件，避免 `stopPropagation` 让定稿失效。

**【易错】** 以为 `whenIdle` 只是为了性能优化。它的目的是不让测量行为污染被测指标，这是正确性问题不是性能问题。

## 验证与边界

- 上报时机的结论可以用 `reportAllChanges: true` 打开观察：控制台会打印每次候选值变化，配合 `delta` 就能看清「定稿」前后的差异。
- `takeRecords` 与 `disconnect` 的顺序不可交换，验证方式是故意反序，观察最后一条指标是否丢失。
- bfcache 的行为在 Chrome 里可用 `chrome://view-http-cache` 与 DevTools 的 Application 面板验证，不同浏览器策略差异较大。
- 本文引用的源码路径为 `code/monitor-platform/packages/browser-utils/src/metrics/`，该目录源自 Google 的 web-vitals 实现（文件头保留 Apache-2.0 许可），二次修改时需遵守原许可。

## 参考文档

**标准 API**

- `PerformanceObserver`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceObserver
- `PerformanceObserver.takeRecords`：https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceObserver/takeRecords
- Page Visibility API：https://developer.mozilla.org/zh-CN/docs/Web/API/Page_Visibility_API
- LCP 指标定义：https://web.dev/articles/lcp

**第三方库**

- `web-vitals`（本模块的上游实现）：https://www.npmjs.com/package/web-vitals

**验证工具链**

- Chrome DevTools Performance 面板：https://developer.chrome.com/docs/devtools/performance/
- Lighthouse：https://developer.chrome.com/docs/lighthouse/overview

## 总结

指标采集的难点不在「怎么算」，而在「什么时候算完」。`bindReporter` 用闭包维护增量，`getVisibilityWatcher` 提供有效性基准，`onLCP` 用两个触发源加一条 bfcache 独立路径决定何时定稿。

三者的分工可以用一句话概括：watcher 决定哪些数据算数，observer 决定数据何时更新，reporter 决定何时交出。改任何一处都会影响最终统计口径，这也是监控 SDK 改动风险高的原因。

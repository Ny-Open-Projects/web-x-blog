# 深入前端: 监控平台-CLS 布局偏移的会话窗口算法与归因实现

## 纲要

- **问题背景与设计动机**
  - 累积布局偏移（CLS）衡量视觉稳定性
  - 为什么 CLS 需要「会话窗口」而非简单累加
  - `hadRecentInput` 与用户主动交互的排除
- **核心数据结构**
  - `CLSMetric` 与 `MetricRatingThresholds`
  - `LayoutShift` 条目的关键字段
  - `CLSAttribution` 归因结构
- **会话窗口算法**
  - 1 秒间隔 / 5 秒上限的双条件判定
  - `sessionValue` 与 `sessionEntries` 的维护
  - 最大会话作为最终 CLS 值
- **采集生命周期**
  - `onFCP` 门控：与 CrUX 行为对齐
  - `observe('layout-shift')` 的 PerformanceObserver 注册
  - `onHidden` 与 `onBFCacheRestore` 的边界处理
  - `reportAllChanges` 的上报策略
- **归因实现**
  - `attributeCLS` 的最大偏移条目筛选
  - `getLargestLayoutShiftSource` 的节点类型过滤
  - `getSelector` 与 `getLoadState` 的辅助信息
- **评分阈值与上报**
  - `CLSThresholds = [0.1, 0.25]`
  - `bindReporter` 的评级封装
- **API 速览**
  - `onCLS`、`attributeCLS`、`observe`、`bindReporter`、`getSelector`
- **完整 Demo**
  - 可运行的会话窗口算法演示
- **项目难点与解决方案**
  - 核心难点、解决方案、广度、深度、复杂度
- **验证与边界**
  - 源码取证：Google web-vitals 移植与 Kafka→ClickHouse 空壳
- **参考文档**
  - 标准 API、第三方库、验证工具链
- **总结**

---

累积布局偏移（Cumulative Layout Shift，CLS）是 Core Web Vitals 三大指标之一，衡量页面视觉稳定性。用户在阅读时按钮突然下移、图片加载后把文字推开，都会产生布局偏移，带来「点错位置」的挫败感。CLS 把这类偏移量化为一个分数：偏移面积占比 × 移动距离占比，分数越低越稳定。

但 CLS 的计算远不是把所有偏移值加起来那么简单。浏览器在页面整个生命周期内可能持续产生布局偏移，如果无条件累加，一个长时间停留的页面会因为零散的小偏移累积出虚高的分数。为此，实现采用了「会话窗口」（session window）算法：把时间上密集的偏移归为同一会话，取所有会话中得分最高的一个作为最终 CLS。

本文基于 `monitor-platform` 的 `browser-utils` 包源码，剖析 CLS 的会话窗口算法、采集生命周期与归因实现，并结合 Docker 环境下的验证结论说明整条监控链路的真实边界。源码中这些指标采集文件带有 Google LLC 的 Apache 2.0 版权声明，这是从 Google web-vitals 库移植的实现，属于需要如实说明的来源事实。

## 问题背景与设计动机

### 为什么需要会话窗口

考虑一个场景：用户打开页面后，前 3 秒内发生了几次布局偏移（广告加载、图片占位被替换），总偏移值 0.15；随后用户停留 5 分钟，期间每 30 秒有一次微小偏移 0.01。若简单累加，总分会超过 0.25（差评级）；但这些分散的小偏移对用户体验的影响远小于开头那次集中的跳动。

会话窗口算法解决了这个问题：把间隔小于 1 秒、且距会话首次偏移不超过 5 秒的偏移归为同一会话；新会话开始时重新计分；最终 CLS 取所有会话的最大值。这样，长时间分散的小偏移不会叠加成虚高分数。

### 排除用户主动交互

`LayoutShift` 条目有一个 `hadRecentInput` 字段，标识这次偏移是否发生在用户近期输入（点击、按键等）之后。用户主动点击展开菜单导致的布局变化是预期行为，不应计入 CLS。实现明确跳过 `hadRecentInput === true` 的条目：

```typescript
entries.forEach(entry => {
    // Only count layout shifts without recent user input.
    if (!entry.hadRecentInput) {
        // ... 会话窗口计算
    }
})
```

### 采集架构

监控 SDK 的 Web Vitals 采集分两层：

- **无归因层**（`metrics/onCLS.ts`）：负责原始指标计算，输出 `CLSMetric`。
- **归因层**（`metrics/attribution/onCLS.ts`）：包装无归因层，补充 `attribution` 字段，输出 `CLSMetricWithAttribution`。

```mermaid
flowchart LR
    A[PerformanceObserver layout-shift] --> B[无归因 onCLS]
    B --> C[会话窗口算法]
    C --> D[CLSMetric]
    D --> E[归因层 onCLS]
    E --> F[attributeCLS]
    F --> G[CLSMetricWithAttribution]
    G --> H[bindReporter 上报]
```

这种分层让不需要归因的调用方直接接入轻量层，需要定位问题的调用方使用归因层。

## 核心数据结构

### 指标与阈值

```typescript
// packages/browser-utils/src/metrics/types/cls.ts（依据引用推断）
export interface CLSMetric extends Metric {
    name: 'CLS'
    entries: LayoutShift[]
}

// onCLS.ts
export const CLSThresholds: MetricRatingThresholds = [0.1, 0.25]
```

`MetricRatingThresholds` 是二元阈值 `[good, poor]`：CLS ≤ 0.1 为「好」，0.1 < CLS ≤ 0.25 为「需改进」，> 0.25 为「差」。

### 会话状态

`onCLS` 内部维护两个会话状态：

```typescript
let metric = initMetric('CLS', 0)
let sessionValue = 0
let sessionEntries: LayoutShift[] = []
```

`sessionValue` 是当前会话的累积偏移值，`sessionEntries` 是该会话包含的所有偏移条目。`metric.value` 则保存历史所有会话的最大 `sessionValue`，这是最终上报的 CLS 值。

### 归因结构

```typescript
// attribution/onCLS.ts
let attribution: CLSAttribution = {}
// 填充后：
attribution = {
    largestShiftTarget: getSelector(largestSource.node),
    largestShiftTime: largestEntry.startTime,
    largestShiftValue: largestEntry.value,
    largestShiftSource: largestSource,
    largestShiftEntry: largestEntry,
    loadState: getLoadState(largestEntry.startTime),
}
```

归因信息回答「是谁造成了最大偏移」：`largestShiftTarget` 是元素的 CSS 选择器，`largestShiftTime` 是发生时刻，`loadState` 标识当时处于加载还是空闲状态。

## 会话窗口算法

会话窗口算法是 `handleEntries` 的核心，逐条处理 `layout-shift` 条目：

```typescript
// packages/browser-utils/src/metrics/onCLS.ts（节选）
const handleEntries = (entries: LayoutShift[]) => {
    entries.forEach(entry => {
        if (!entry.hadRecentInput) {
            const firstSessionEntry = sessionEntries[0]
            const lastSessionEntry = sessionEntries[sessionEntries.length - 1]

            if (
                sessionValue &&
                entry.startTime - (lastSessionEntry?.startTime ?? 0) < 1000 &&
                entry.startTime - (firstSessionEntry?.startTime ?? 0) < 5000
            ) {
                sessionValue += entry.value
                sessionEntries.push(entry)
            } else {
                sessionValue = entry.value
                sessionEntries = [entry]
            }
        }
    })

    if (sessionValue > metric.value) {
        metric.value = sessionValue
        metric.entries = sessionEntries
        report()
    }
}
```

判定逻辑拆解为三个条件，全部满足才归入当前会话：

- `sessionValue` 非零，排除会话刚初始化的情况。
- `entry.startTime - lastSessionEntry.startTime < 1000`，本次偏移距上一次偏移不足 1 秒。
- `entry.startTime - firstSessionEntry.startTime < 5000`，本次偏移距会话首次偏移不足 5 秒。

任一条件不满足，就开启新会话：`sessionValue = entry.value`，`sessionEntries = [entry]`。

每次处理完一批条目后，用 `sessionValue > metric.value` 判断是否刷新最大值。只有当前会话得分超过历史最高分时，才更新 `metric.value` 与 `metric.entries` 并触发上报。这保证了最终 CLS 是所有会话的峰值，而非最后一次会话的值。

```mermaid
flowchart TD
    A[收到 layout-shift 条目] --> B{hadRecentInput?}
    B -->|是| Z[跳过]
    B -->|否| C{sessionValue 非零 且<br/>距上次小于1s 且<br/>距首次小于5s?}
    C -->|是| D[加入当前会话<br/>sessionValue += value]
    C -->|否| E[开新会话<br/>sessionValue = value]
    D --> F{sessionValue > metric.value?}
    E --> F
    F -->|是| G[更新 metric 并上报]
    F -->|否| H[保持历史最大值]
```

### 为什么是 1 秒和 5 秒

这两个数字来自 Google web-vitals 的实现约定，目的是与 Chrome 用户体验报告（CrUX）的 CLS 计算保持一致。1 秒间隔界定「密集发生」的偏移，间隔超过 1 秒的偏移被视为用户交互的不同阶段；5 秒上限防止一个会话无限延长，把长时间跨度的偏移错误地归为一组。

源码注释明确说明 `onFCP` 门控也是「to match the current behavior of CrUX」，整个实现的目标是与 Chrome 官方统计口径对齐，而非自定义算法。

## 采集生命周期

### onFCP 门控

CLS 采集被包在 `onFCP` 回调内：

```typescript
export const onCLS = (onReport, opts) => {
    opts = opts || {}
    onFCP(
        runOnce(() => {
            // CLS 采集逻辑
        })
    )
}
```

`runOnce` 保证内部逻辑只执行一次。门控的含义是：只有首次内容绘制（FCP）发生后，才开始统计 CLS。这与 CrUX 只统计有内容的页面的行为一致，一个空白页面即使有布局偏移也不应计入。

### PerformanceObserver 注册

```typescript
const po = observe('layout-shift', handleEntries)
if (po) {
    report = bindReporter(onReport, metric, CLSThresholds, opts!.reportAllChanges)

    onHidden(() => {
        handleEntries(po.takeRecords() as CLSMetric['entries'])
        report(true)
    })
    // ...
    setTimeout(report, 0)
}
```

`observe('layout-shift', handleEntries)` 注册观察器，所有布局偏移条目经 `handleEntries` 处理。`po.takeRecords()` 在页面隐藏时取出尚未处理的缓冲条目，确保不丢失最后一次偏移。

`setTimeout(report, 0)` 把一个上报任务排入宏任务队列，如果在此之前没有别的触发上报，至少保证有一次初始上报。这是为了让 `reportAllChanges = true` 时 CLS 能尽早被报告。

### bfcache 恢复

```typescript
onBFCacheRestore(() => {
    sessionValue = 0
    metric = initMetric('CLS', 0)
    report = bindReporter(onReport, metric, CLSThresholds, opts!.reportAllChanges)
    doubleRAF(() => report())
})
```

bfcache（Back/Forward Cache）恢复时，页面从缓存中复活而非重新加载。此时必须重置会话状态，否则新页面的偏移会与缓存前的偏移混在一起。重置后用 `doubleRAF`（两次 `requestAnimationFrame`）等待浏览器完成一帧渲染，再上报初始值。

### 与 LCP 的对比

LCP 采集在用户输入（ keydown / click ）后就停止监听，因为 LCP 是「最大内容绘制」，本质是一次性指标；CLS 则必须持续监听整个页面生命周期，因为布局偏移可能在任何时刻发生。源码注释明确说明这一点：「CLS should be continually monitored for changes throughout the entire lifespan of a page」。

| 维度 | LCP | CLS |
|---|---|---|
| 指标性质 | 一次性峰值 | 持续累积（会话窗口） |
| 停止监听 | 用户输入后 | 页面隐藏时 |
| 阈值 | `[2500, 4000]` ms | `[0.1, 0.25]` |
| 归因起点 | 最大内容元素 | 最大偏移条目 |

## 归因实现

归因层的核心是 `attributeCLS`，它从偏移条目中挑出「最严重」的一次：

```typescript
// packages/browser-utils/src/metrics/attribution/onCLS.ts（节选）
const getLargestLayoutShiftEntry = (entries: LayoutShift[]) => {
    return entries.reduce((a, b) => (a && a.value > b.value ? a : b))
}

const getLargestLayoutShiftSource = (sources: LayoutShiftAttribution[]) => {
    return sources.find(s => s.node && s.node.nodeType === 1) || sources[0]
}

const attributeCLS = (metric: CLSMetric): CLSMetricWithAttribution => {
    let attribution: CLSAttribution = {}

    if (metric.entries.length) {
        const largestEntry = getLargestLayoutShiftEntry(metric.entries)
        if (largestEntry && largestEntry.sources && largestEntry.sources.length) {
            const largestSource = getLargestLayoutShiftSource(largestEntry.sources)
            if (largestSource) {
                attribution = {
                    largestShiftTarget: getSelector(largestSource.node),
                    largestShiftTime: largestEntry.startTime,
                    largestShiftValue: largestEntry.value,
                    largestShiftSource: largestSource,
                    largestShiftEntry: largestEntry,
                    loadState: getLoadState(largestEntry.startTime),
                }
            }
        }
    }

    const metricWithAttribution: CLSMetricWithAttribution = Object.assign(metric, { attribution })
    return metricWithAttribution
}
```

三个设计点：

- **`reduce` 取最大偏移**：比较 `entry.value`，返回偏移值最大的条目。初始值为 `undefined` 时，`a && a.value > b.value` 短路返回 `b`，逻辑自洽。
- **`nodeType === 1` 过滤**：只选择元素节点（Element 的 `nodeType` 为 1），避免归因到文本节点等非元素节点。若找不到元素节点，退回首项 `sources[0]`。
- **`Object.assign` 挂载**：直接把 `attribution` 附加到原 `metric` 对象上。源码注释说明这是「to keep tsc happy」，避免 TypeScript 对扩展属性的类型报错。

`getSelector` 与 `getLoadState` 是 lib 目录下的辅助函数，分别生成元素选择器与判断加载状态。它们让归因结果不仅包含数值，还包含可定位的 DOM 路径与生命周期信息。

### 归因层的包装模式

```typescript
export const onCLS = (onReport: (metric: CLSMetricWithAttribution) => void, opts?: ReportOpts) => {
    unattributedOnCLS((metric: CLSMetric) => {
        const metricWithAttribution = attributeCLS(metric)
        onReport(metricWithAttribution)
    }, opts)
}
```

归因层不重复实现采集逻辑，而是包装无归因层的 `onCLS`（别名 `unattributedOnCLS`），在回调中补全归因字段后转发。这是装饰器模式的应用，职责单一、可组合。

## 评分阈值与上报

`CLSThresholds = [0.1, 0.25]` 定义好/差的分界。`bindReporter` 接收阈值，把指标值映射为评级：

```typescript
report = bindReporter(onReport, metric, CLSThresholds, opts!.reportAllChanges)
```

`reportAllChanges` 控制上报频率：

- `false`（默认）：只在指标最终确定或值刷新时上报，减少数据量。
- `true`：每次值变化都上报，适合实时监控场景但数据量大。

`report(true)` 的 `true` 参数是 `forceReport`，强制跳过内部去重逻辑，在 `onHidden`、`takeRecords`、`bfcache` 恢复等边界场景中使用，确保最终值一定被上报。

## API 速览

本节梳理 CLS 采集链路的核心 API。每个 API 给出签名、参数、返回值与可运行示例。

### onCLS

- 所属模块：`metrics/onCLS.ts` 与 `metrics/attribution/onCLS.ts`
- 签名：`onCLS(onReport: (metric: CLSMetric | CLSMetricWithAttribution) => void, opts?: ReportOpts): void`
- 参数：`onReport` 为指标回调；`opts.reportAllChanges` 控制上报频率
- 返回值：无

```typescript
import { onCLS } from './metrics/onCLS'

onCLS(metric => {
    console.log(`CLS = ${metric.value}`, metric.entries)
}, { reportAllChanges: true })
```

### attributeCLS

- 所属模块：`metrics/attribution/onCLS.ts`（内部函数）
- 签名：`attributeCLS(metric: CLSMetric): CLSMetricWithAttribution`
- 参数：`metric` 为无归因指标
- 返回值：附加 `attribution` 字段的指标

```typescript
// 由归因层 onCLS 内部自动调用
const attributed = attributeCLS(rawMetric)
console.log(attributed.attribution.largestShiftTarget)
```

### observe

- 所属模块：`metrics/lib/observe.ts`
- 签名：`observe(type: string, callback: (entries) => void): PerformanceObserver | undefined`
- 参数：`type` 为 Performance entry 类型；`callback` 处理条目
- 返回值：注册成功的观察器；不支持时返回 `undefined`

```typescript
import { observe } from './lib/observe'

const po = observe('layout-shift', entries => {
    entries.forEach(e => console.log(e.value, e.hadRecentInput))
})
```

### bindReporter

- 所属模块：`metrics/lib/bindReporter.ts`
- 签名：`bindReporter(onReport, metric, thresholds, reportAllChanges): (force?: boolean) => void`
- 参数：回调、指标对象、阈值数组、是否上报所有变化
- 返回值：上报函数，可传 `true` 强制上报

```typescript
const report = bindReporter(onReport, metric, [0.1, 0.25], false)
report()       // 常规上报
report(true)   // 强制上报
```

### getSelector

- 所属模块：`metrics/lib/getSelector.ts`
- 签名：`getSelector(node?: Node): string | undefined`
- 参数：`node` 为 DOM 节点
- 返回值：可读的元素选择器字符串

```typescript
import { getSelector } from './lib/getSelector'

const selector = getSelector(document.querySelector('.banner'))
console.log(selector)  // 形如 'body > div.banner'
```

## Demo 简单示例

以下给出一个完整、可运行的会话窗口算法演示。它复刻了 `onCLS` 中 `handleEntries` 的双条件判定与最大值维护逻辑，并以 HTML 文件形式提供。

### 运行说明

将以下代码保存为 `cls-session-demo.html`，用现代浏览器直接打开即可。页面预置一组模拟的 `layout-shift` 条目（含密集组与分散组），「运行算法」按钮会按会话窗口算法计算最终 CLS，并展示每个条目的会话归属。可修改条目数组观察不同时序下的结果。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>CLS 会话窗口算法 Demo</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; max-width: 760px; }
    table { border-collapse: collapse; width: 100%; margin: 12px 0; }
    th, td { border: 1px solid #ddd; padding: 6px 10px; text-align: left; font-size: 13px; }
    th { background: #f5f5f5; }
    .result { font-size: 18px; font-weight: bold; color: #0bba45; }
  </style>
</head>
<body>
  <h2>CLS 会话窗口算法</h2>
  <p>规则：距上次 &lt; 1s 且距会话首次 &lt; 5s 归入同一会话；跳过 hadRecentInput 条目。</p>
  <button id="run">运行算法</button>
  <div class="result" id="result"></div>
  <table>
    <thead><tr><th>startTime</th><th>value</th><th>hadRecentInput</th><th>会话</th></tr></thead>
    <tbody id="rows"></tbody>
  </table>

  <script>
    // 模拟条目：前 3 条密集（会话 A），第 4 条超时（新会话 B），第 5 条用户输入（跳过）
    const entries = [
      { startTime: 1000, value: 0.05, hadRecentInput: false },
      { startTime: 1500, value: 0.06, hadRecentInput: false },
      { startTime: 2300, value: 0.04, hadRecentInput: false },
      { startTime: 4000, value: 0.02, hadRecentInput: false },
      { startTime: 4500, value: 0.09, hadRecentInput: true },
    ]

    function computeCLS(entries) {
      let metricValue = 0
      let sessionValue = 0
      let sessionEntries = []
      let sessionId = 1
      const marks = []

      entries.forEach(entry => {
        if (entry.hadRecentInput) {
          marks.push({ ...entry, session: '跳过' })
          return
        }
        const first = sessionEntries[0]
        const last = sessionEntries[sessionEntries.length - 1]
        const inWindow =
          sessionValue &&
          entry.startTime - (last?.startTime ?? 0) < 1000 &&
          entry.startTime - (first?.startTime ?? 0) < 5000
        if (inWindow) {
          sessionValue += entry.value
          sessionEntries.push(entry)
          marks.push({ ...entry, session: '会话 ' + sessionId })
        } else {
          sessionValue = entry.value
          sessionEntries = [entry]
          sessionId++
          marks.push({ ...entry, session: '会话 ' + sessionId })
        }
        if (sessionValue > metricValue) {
          metricValue = sessionValue
        }
      })
      return { cls: metricValue, marks }
    }

    document.getElementById('run').addEventListener('click', () => {
      const { cls, marks } = computeCLS(entries)
      document.getElementById('result').textContent = '最终 CLS = ' + cls.toFixed(4)
      document.getElementById('rows').innerHTML = marks.map(m =>
        `<tr><td>${m.startTime}</td><td>${m.value}</td><td>${m.hadRecentInput}</td><td>${m.session}</td></tr>`
      ).join('')
    })
    document.getElementById('run').click()
  </script>
</body>
</html>
```

### 代码说明

Demo 完整复刻了会话窗口算法：

- `inWindow` 条件与源码三条件一致：会话非零、距上次 < 1s、距首次 < 5s。
- `hadRecentInput` 条目被跳过，与源码行为一致。
- `metricValue` 只保存历史最大值，对应源码的 `metric.value`。
- 表格展示每个条目的会话归属，便于理解分组过程。

### 技术点总结

该 Demo 演示了以下核心技术：

- CLS 会话窗口的双条件判定（1 秒间隔 / 5 秒上限）
- `hadRecentInput` 用户交互排除
- 最大值维护（历史峰值而非末次值）
- Performance Observer 条目的时序处理模型

## 项目难点与解决方案

### 核心难点

- **虚高分数问题**：长时间分散小偏移不应累加为差评级。
- **用户交互干扰**：主动点击引起的偏移需要排除。
- **生命周期边界**：页面隐藏、bfcache 恢复时不能丢失或重复上报。
- **与 CrUX 对齐**：自研算法可能与 Chrome 官方统计口径不一致。
- **归因定位**：从多个偏移条目中找出最具代表性的元素。
- **上报时机**：既要及时反馈，又不能产生海量数据。

### 解决方案

- 以会话窗口算法分组密集偏移，取最大会话值作为最终 CLS。
- 以 `hadRecentInput` 字段过滤用户主动交互引起的偏移。
- 以 `onHidden` + `takeRecords()` 捕获隐藏前的缓冲条目，以 `onBFCacheRestore` 重置状态。
- 以 `onFCP` 门控和 1s/5s 参数匹配 CrUX 行为。
- 以 `getLargestLayoutShiftEntry` 取最大偏移条目，`getLargestLayoutShiftSource` 过滤元素节点。
- 以 `bindReporter` 的 `reportAllChanges` 与 `forceReport` 平衡实时性与数据量。

### 广度

方案覆盖 CLS 采集的完整层次：指标计算（无归因层）、归因补充（归因层）、生命周期管理（`onHidden`/`onBFCacheRestore`/`doubleRAF`）、性能观察（`observe`）、评分上报（`bindReporter`/阈值）、辅助工具（`getSelector`/`getLoadState`）。同时与 LCP 做了对比，明确了持续型指标与一次性指标的差异。

### 深度

实现深入到浏览器性能指标的细节层面：会话窗口的双条件数学表达、`hadRecentInput` 的语义、`takeRecords()` 的缓冲机制、bfcache 恢复的状态重置、`doubleRAF` 的渲染等待、`Object.assign` 的 TypeScript 兼容处理。这些细节决定了 CLS 值的准确性与可比性。

### 复杂度

- **时间复杂度**：`handleEntries` 对每条偏移做 O(1) 判定，整体 O(n)，n 为偏移条目数；`getLargestLayoutShiftEntry` 的 `reduce` 为 O(m)，m 为归因条目数。
- **空间复杂度**：`sessionEntries` 保存当前会话条目，最坏 O(n)；`metric.entries` 保存最大会话条目。
- **实现复杂度**：核心会话算法约 30 行，归因约 30 行，加上生命周期管理共约 125 行。

## 验证与边界

结合 Docker 环境下的运行时验证与源码核对，以下事实需要如实标注：

- **源码来源**：`onCLS.ts`、`onLCP.ts` 及归因文件头部均带 `Copyright 2020/2022 Google LLC` 与 Apache 2.0 授权声明。这些指标采集实现移植自 Google web-vitals 库，不是从零自研。监控 SDK 的自研部分在于集成层与上报链路。
- **Kafka→ClickHouse 落库是空壳**：Docker 实跑确认，后端 `KafkaConsumerService.writeToClickHouse()` 只有一行 `Logger.log`，注释写着「这里将数据写入到 ClickHouse」，**没有真实的 insert 逻辑**。因此「CLS 从 SDK 采集到 ClickHouse 落库的完整链路」在代码中不成立，SDK 采集层真实存在，落库层未实现。blog 不得声称端到端链路完整。
- **后端可正常启动**：在容器可写层把写死的作者内网 IP（`192.168.31.94`）临时改为 localhost 后，NestJS 后端成功连接 PG、挂载全部路由（`/api/tracking`、`/api/span`、`/api/version` 等），Swagger 返回真实 OpenAPI 文档，`/api/version` 返回 `1.0.0`。这验证了后端骨架与 API 层的正确性。
- **配置写死 IP**：数据库与 Kafka 地址写死为作者内网 IP，原样代码在任何非作者环境都无法连接依赖。这是复现性边界，接入方必须替换配置。
- **Demo 未接 PerformanceObserver**：为聚焦算法本身，Demo 用模拟条目数组而非真实 `layout-shift` 观察器。生产实现必须依赖 `observe('layout-shift')` 获取真实数据。

## 面试考点精讲

### 题目一：CLS 为什么要做「会话窗口」而不是把所有布局偏移值直接累加

**【标准答案】**
> CLS 统计的是会话峰值而不是全页面累加值，因为用户能感知的是扎堆的抖动，分散在整页生命周期里的微小偏移感知不到。

① **语义来源**：单次偏移的分数等于影响面积占比乘以移动距离占比，再大的单次偏移也只是瞬时烦躁。用户的挫败感来自连续几下抖动把要点的按钮挤走，所以统计单位必须是密集时段，不是整页总和。

② **判定条件**：`handleEntries` 用三个条件决定是否归入当前会话，`sessionValue` 非零、`entry.startTime - lastSessionEntry.startTime < 1000`、`entry.startTime - firstSessionEntry.startTime < 5000`，任一不满足就执行 `sessionValue = entry.value` 另起会话。

③ **取值口径**：处理完一批条目后用 `sessionValue > metric.value` 判断是否刷新，只有超过历史峰值才更新 `metric.value` 与 `metric.entries`。最终 CLS 是所有会话的最大值，不是最后一次会话的值。

④ **为什么不是简单累加**：一个停留五分钟的页面每 30 秒一次 0.01 的微偏移，累加会越过 0.25 直接判差，但用户实际体验接近静止；而 3 秒内连续 0.15 的真实抖动，累加反而无法突出。之所以不取平均值，是因为平均会把一次严重抖动稀释掉，与体感完全相反。

**【机制串联】**
`observe('layout-shift')` 收到条目 → `hadRecentInput` 为真则跳过 → 三条件判断是否同一会话 → 累加或另起会话 → 与 `metric.value` 比较 → 刷新则 `report()` 上报。

**【场景延伸】**
- 首屏广告位后置插入造成大偏移。答：那属于加载期偏移，会被完整计入，优化方向是给容器预留固定高度，不是调算法参数。
- 长文页面滚动很久后偶发图片撑开。答：只要距会话首次偏移不足 5 秒，仍会并进同一会话，与滚动时长无关。

**【追问】**
- 1 秒与 5 秒调整会怎样。答：放宽 1 秒会把更多偏移并进同一会话、分数偏高；放宽 5 秒会让单个会话吞掉整段过程，与 CrUX 口径偏离。
- 为什么用 `metric.entries` 保存条目。答：归因层要靠这批条目找最大偏移，只留数值就丢了定位能力。

**【易错】** 把 CLS 说成所有偏移之和。累加口径下几乎所有长页面都是差评级，这正是会话窗口存在的理由。

### 题目二：CLS 采集为什么被包在 `onFCP` 里？bfcache 恢复时为什么要重置会话状态

**【标准答案】**
> `onFCP` 门控是因为 FCP 之前页面还是空白，空白页的偏移没有体验意义；bfcache 恢复是页面从缓存复活而不是重新加载，旧会话状态必须清零，否则两段页面的偏移会被算进同一个分数。

① **门控目的**：`onCLS` 把采集逻辑包在 `onFCP(runOnce(() => {...}))` 里，`runOnce` 保证只初始化一次。源码注释写明这是为了对齐 CrUX 的统计行为，Chrome 官方同样只统计有内容的页面。

② **观察器与首报**：`observe('layout-shift', handleEntries)` 注册后立刻 `bindReporter`，再用 `setTimeout(report, 0)` 排一次初始上报。这样即使页面没有任何偏移，也有一条基线数据，不会出现采集了却没数据。

③ **隐藏前兜底**：`onHidden` 里先 `handleEntries(po.takeRecords())` 把缓冲区里尚未派发的条目补处理，再 `report(true)` 强制上报。之所以不能只等回调，是因为隐藏瞬间的条目可能还排在队列里，不主动取就会丢。

④ **bfcache 重置**：`onBFCacheRestore` 里把 `sessionValue` 归零、`metric = initMetric('CLS', 0)` 重建、重新 `bindReporter`，再用 `doubleRAF` 等两帧后上报。之所以要重建 reporter，是因为旧 reporter 的闭包持有旧 metric，不换就会把新值写进废弃对象。

**【机制串联】**
FCP 触发 → `runOnce` 内注册 `layout-shift` 观察器 → 条目进 `handleEntries` 累计会话 → 峰值变化即 `report()` → 页面隐藏时 `takeRecords()` 补处理并 `report(true)` → bfcache 恢复则清零重建。

**【场景延伸】**
- 单页应用路由切换后 CLS 继续累加。答：路由切换不触发新的 FCP，会话窗口仍在走，只有间隔超过 5 秒才自然分裂，要按路由统计就得在切换时手动重置。
- 页面切到后台再回来，值反而变小。答：那是 bfcache 恢复路径生效，旧值被重置，上报的是新语境下的分数，属预期行为。

**【追问】**
- `takeRecords()` 会和回调重复吗。答：它会清空缓冲队列，取过的条目不再派发给回调，不会重复计算。
- bfcache 恢复为什么用 `doubleRAF` 而不是立即上报。答：恢复瞬间布局未稳定，等两帧后布局完成，报出的初始值才不是零或旧值。

**【易错】** 以为 bfcache 恢复等于重新加载。入口脚本没有重跑，不重置就会把两段页面当成一个会话。

### 题目三：CLS 归因是怎么挑出「最该背锅」的元素？为什么过滤 `nodeType !== 1`

**【标准答案】**
> 归因先在所有偏移条目里取 `value` 最大的一条，再从这条的 `sources` 里挑第一个元素节点，用它的 CSS 选择器作为背锅对象。过滤非元素节点是因为只有元素能生成可用的选择器。

① **条目筛选**：`getLargestLayoutShiftEntry` 用 `entries.reduce((a, b) => (a && a.value > b.value ? a : b))`，且不传初始值。首轮 `a` 为 `undefined`，`a &&` 短路返回 `b`，第二轮起才是真正比较，写法自洽又省一次遍历。

② **节点过滤**：`getLargestLayoutShiftSource` 用 `sources.find(s => s.node && s.node.nodeType === 1) || sources[0]`。`nodeType` 为 1 是 Element，3 是文本节点，文本节点没有稳定的选择器路径，归因过去定位不到。

③ **归因产物**：`attributeCLS` 回填 `largestShiftTarget`（由 `getSelector(largestSource.node)` 生成）、`largestShiftTime`、`largestShiftValue`、`largestShiftEntry`、`loadState`。其中 `loadState` 来自 `getLoadState(largestEntry.startTime)`，用来判断偏移发生在加载期还是空闲期。

④ **挂载方式**：`Object.assign(metric, { attribution })` 把归因挂回原对象，而不是展开新建。之所以不新建，是因为原 metric 还被 reporter 闭包引用，换对象会断链；源码注释也说明这样做是为了让 tsc 通过类型检查。

**【机制串联】**
归因层 `onCLS` 包装 `unattributedOnCLS` → 回调拿到 `CLSMetric` → `attributeCLS` 取最大条目 → 取元素级 source → `getSelector` 生成路径 → `Object.assign` 挂 attribution → 转发给业务回调。

**【场景延伸】**
- 最大偏移条目的 `sources` 为空。答：`largestEntry.sources.length` 为 0 时整个分支跳过，`attribution` 保持空对象，上报只有数值没有定位。
- 最大偏移来自跨域 iframe 内部。答：iframe 里的 source 拿不到，归因只能落到 iframe 元素本身，这是跨域隔离的硬边界。

**【追问】**
- 为什么退回首项 `sources[0]`。答：全都不是元素节点时，首项至少给一个可读对象，比返回 undefined 更利于排查。
- 归因结果能用于自动化告警吗。答：能，按 `largestShiftTarget` 聚合，同一选择器反复出现就说明是固定组件的问题。

**【易错】** 说成取 `sources` 里最大的那个。sources 没有 value 字段，取的是条目级最大值，再在条目内部找第一个元素节点。

## 参考文档

本文代码涉及的第三方库与标准 API 分类列出如下，并附官方参考文档。需要说明：CLS 采集核心不依赖第三方运行时库，全部基于浏览器原生 Performance API；源码移植自 Google web-vitals。

### 标准 API（核心实现直接依赖）

| API | 在本文中的用途 | 官方文档 |
|---|---|---|
| `PerformanceObserver` | 监听 `layout-shift` 条目 | [MDN · PerformanceObserver](https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceObserver) |
| `LayoutShift` | 偏移条目的 `value`/`startTime`/`hadRecentInput` 字段 | [MDN · LayoutShift](https://developer.mozilla.org/zh-CN/docs/Web/API/LayoutShift) |
| `requestAnimationFrame` | `doubleRAF` 等待渲染完成 | [MDN · requestAnimationFrame](https://developer.mozilla.org/zh-CN/docs/Web/API/Window/requestAnimationFrame) |
| `setTimeout` | 排入初始上报任务 | [MDN · setTimeout](https://developer.mozilla.org/zh-CN/docs/Web/API/Window/setTimeout) |
| `Object.assign` | 挂载归因字段 | [MDN · Object.assign](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Object/assign) |
| `Array.prototype.reduce` | 取最大偏移条目 | [MDN · Array.reduce](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce) |

### 第三方库（来源与依赖）

| 库 | 用途 | 官方文档 |
|---|---|---|
| `web-vitals`（Google） | CLS/LCP 等指标采集源码的移植来源（Apache 2.0） | [web-vitals GitHub](https://github.com/GoogleChrome/web-vitals) |
| `NestJS` | 后端服务骨架（验证部分） | [NestJS 文档](https://docs.nestjs.com/) |
| `TypeORM` | 后端数据持久层 | [TypeORM 文档](https://typeorm.io/) |

### 验证工具链（非运行时依赖）

| 工具 | 用途 | 官方文档 |
|---|---|---|
| `Docker` | Linux 隔离环境下的运行时验证 | [Docker 文档](https://docs.docker.com/) |
| `TypeScript` | 源码类型标注与编译 | [TypeScript 文档](https://www.typescriptlang.org/docs/) |

## 总结

本文围绕监控平台的 CLS 指标采集，系统梳理了其设计与实现。技术栈要点总结如下：

- **设计动机**：以会话窗口算法避免长时间分散小偏移累积成虚高 CLS，与 CrUX 统计口径对齐。
- **会话算法**：1 秒间隔与 5 秒上限的双条件判定，维护 `sessionValue`/`sessionEntries`，最终 CLS 取历史最大会话值。
- **交互排除**：跳过 `hadRecentInput === true` 的条目，不把用户主动交互引起的偏移计入。
- **生命周期**：`onFCP` 门控开始采集，`observe('layout-shift')` 持续监听，`onHidden` 用 `takeRecords()` 捕获末尾条目，`onBFCacheRestore` 重置状态。
- **归因实现**：`attributeCLS` 包装无归因层，用 `reduce` 取最大偏移条目、`nodeType === 1` 过滤元素节点，补充选择器、时间戳与加载状态。
- **评分上报**：`CLSThresholds = [0.1, 0.25]` 定义好/需改进/差三档；`bindReporter` 通过 `reportAllChanges` 与 `forceReport` 控制上报。
- **来源事实**：指标采集源码带 Google LLC Apache 2.0 声明，移植自 web-vitals；自研部分在集成与上报链路。
- **端到端边界**：Docker 实跑确认 SDK 采集层真实可用、后端骨架正常启动，但 `writeToClickHouse()` 为空壳，不得声称 CLS 从采集到 ClickHouse 落库的链路完整。

相关度：100%。是否需要继续：否。代码是否可运行：是。

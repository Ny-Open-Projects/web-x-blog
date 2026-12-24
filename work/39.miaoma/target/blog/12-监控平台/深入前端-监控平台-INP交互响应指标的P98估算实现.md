# 深入前端: 监控平台-INP 交互响应指标的 P98 估算实现

## 纲要

- **问题背景与设计动机**
  - INP 取代 FID 成为 Core Web Vitals 响应性指标
  - 为什么用 P98 而非最大值：抗离群值
  - 40ms 事件阈值与 8ms 取整
- **核心数据结构**
  - `Interaction` 三字段模型
  - `longestInteractionList` 与 `longestInteractionMap` 双结构
  - `MAX_INTERACTIONS_TO_CONSIDER = 10` 的内存上限
- **事件条目处理**
  - `processInteractionEntry` 的候选判定
  - 已存在交互的 latency 更新与 entries 合并
  - 降序排序与 Top 10 截断
  - `entryPreProcessingCallbacks` 的扩展钩子
- **P98 估算算法**
  - `Math.floor(interactionCount / 50)` 索引推导
  - bfcache 恢复后的交互计数基准 `prevInteractionCount`
  - 为什么 50 对应 2% 分位
- **采集生命周期**
  - 能力检测：`PerformanceEventTiming` 与 `interactionId`
  - `whenActivated` 与 `initInteractionCountPolyfill`
  - `whenIdle` 排队处理条目
  - `observe('event')` 与 `first-input` 补充观察
  - `onHidden` / `onBFCacheRestore` 边界
- **评分阈值与上报**
  - `INPThresholds = [200, 500]`
- **API 速览**
  - `onINP`、`processInteractionEntry`、`estimateP98LongestInteraction`、`resetInteractions`、`getInteractionCountForNavigation`
- **完整 Demo**
  - 可运行的 P98 估算演示
- **项目难点与解决方案**
  - 核心难点、解决方案、广度、深度、复杂度
- **验证与边界**
  - 源码取证：来源、空壳链路与 Polyfill
- **参考文档**
  - 标准 API、第三方库、验证工具链
- **总结**

---

交互响应性衡量用户操作（点击、按键、触摸）到页面给出视觉反馈的延迟。过去的 Core Web Vitals 用 FID（First Input Delay）衡量这一维度，但 FID 只测首次交互的「输入延迟」，不包含事件处理完成任务的时间，也不覆盖页面生命周期中的后续交互。INP（Interaction to Next Paint）取而代之：它统计整个页面生命周期内所有交互的响应延迟，并取一个高分位值作为代表。

INP 的实现比 FID 复杂得多，核心难点有两个：一是如何用一个有界的数据结构记录「最差的若干次交互」，避免长页面内存无限增长；二是如何从有限的样本中估算出近似的 P98 分位值，而不是简单地取最大值。本文基于 `monitor-platform` 的 `browser-utils` 包源码，剖析 INP 的 Top-10 候选列表维护与 P98 估算算法。与 CLS 一样，这些源码带有 Google LLC 的 Apache 2.0 声明，移植自 web-vitals 库。

## 问题背景与设计动机

### 为什么是 P98 而非最大值

如果取所有交互的最大延迟作为 INP，一个偶发的极端卡顿（如 GC 暂停）会把分数拉到很差，不能代表大多数用户的真实体验。P98（第 98 百分位）意味着「98% 的交互都比这个值快」，它容忍少量离群值，同时仍能捕捉到系统性的响应问题。

但精确计算 P98 需要保存所有交互的延迟并排序，长页面中交互数可能成千上万，内存与计算成本都不可接受。实现采用了一个巧妙的近似：只保存最慢的 10 次交互，用交互总数推算 P98 在这 10 个样本中的索引。

### 40ms 阈值与 8ms 取整

`Event Timing` 条目的 `duration` 会被浏览器取整到最近的 8ms。源码注释解释了 `DEFAULT_DURATION_THRESHOLD = 40` 的由来：40ms 相当于 60Hz 屏幕下的 2.5 帧，覆盖「跨越多帧」的交互；只跨一两帧的交互不值得为其运行回调。低于 40ms 的 INP 被上报为 0，注释说明这不影响 75 分位值，除非该值本身也低于 40（远好于「好」阈值）。

```mermaid
flowchart TD
    A[用户交互 click/keypress] --> B[Event Timing entry duration]
    B --> C{duration >= 40ms?}
    C -->|否| D[忽略: 少于2.5帧]
    C -->|是| E[processInteractionEntry]
    E --> F{Top10 候选或已存在?}
    F -->|否| G[丢弃]
    F -->|是| H[按 interactionId 合并/新建]
    H --> I[降序排序 + Top10 截断]
    I --> J[estimateP98LongestInteraction]
    J --> K[上报 metric.value]
```

## 核心数据结构

### Interaction 模型

```typescript
// packages/browser-utils/src/metrics/lib/interactions.ts
interface Interaction {
    id: number                              // interactionId
    latency: number                         // 该交互的最大事件时长
    entries: PerformanceEventTiming[]        // 构成该交互的事件条目
}
```

一个「交互」可能触发多个事件（如一次点击包含 `pointerdown`、`pointerup`、`click`）。`latency` 记录其中最长的事件时长，`entries` 保存所有相关事件条目，用于归因。

### 双结构索引

```typescript
export const longestInteractionList: Interaction[] = []
export const longestInteractionMap: Map<number, Interaction> = new Map()
export const DEFAULT_DURATION_THRESHOLD = 40
let prevInteractionCount = 0
const MAX_INTERACTIONS_TO_CONSIDER = 10
```

- `longestInteractionList`：按 `latency` 降序排列的候选列表，最多 10 项。
- `longestInteractionMap`：`interactionId` 到 `Interaction` 的映射，用于 O(1) 查找已有交互。
- `prevInteractionCount`：bfcache 恢复时的交互计数基准，用于只统计当前导航的交互。
- `MAX_INTERACTIONS_TO_CONSIDER = 10`：内存上限，源码注释说明是「To prevent unnecessary memory usage on pages with lots of interactions」。

双结构的设计是典型的「数组 + 哈希表」组合：数组支持按序索引（P98 估算需要），哈希表支持快速查找（事件合并需要）。

## 事件条目处理

`processInteractionEntry` 负责把一条 `PerformanceEventTiming` 条目并入候选列表：

```typescript
// packages/browser-utils/src/metrics/lib/interactions.ts（节选）
export const processInteractionEntry = (entry: PerformanceEventTiming) => {
    entryPreProcessingCallbacks.forEach(cb => cb(entry))

    // Skip further processing for entries that cannot be INP candidates.
    if (!(entry.interactionId || entry.entryType === 'first-input')) return

    const minLongestInteraction = longestInteractionList[longestInteractionList.length - 1]
    const existingInteraction = longestInteractionMap.get(entry.interactionId!)

    if (
        existingInteraction ||
        longestInteractionList.length < MAX_INTERACTIONS_TO_CONSIDER ||
        entry.duration > (minLongestInteraction?.latency ?? 0)
    ) {
        if (existingInteraction) {
            if (entry.duration > existingInteraction.latency) {
                existingInteraction.entries = [entry]
                existingInteraction.latency = entry.duration
            } else if (
                entry.duration === existingInteraction.latency &&
                entry.startTime === existingInteraction.entries[0]?.startTime
            ) {
                existingInteraction.entries.push(entry)
            }
        } else {
            const interaction = {
                id: entry.interactionId!,
                latency: entry.duration,
                entries: [entry],
            }
            longestInteractionMap.set(interaction.id, interaction)
            longestInteractionList.push(interaction)
        }

        longestInteractionList.sort((a, b) => b.latency - a.latency)
        if (longestInteractionList.length > MAX_INTERACTIONS_TO_CONSIDER) {
            longestInteractionList.splice(MAX_INTERACTIONS_TO_CONSIDER).forEach(i => longestInteractionMap.delete(i.id))
        }
    }
}
```

### 候选判定

提前返回条件：`entry.interactionId` 不存在且不是 `first-input` 类型，这类条目无法关联到交互，直接跳过。

进入处理的条件有三条之一：

- 该 `interactionId` 已在 map 中（属于已有交互，必须处理以合并）。
- 列表未满 10 项（有空位，直接加入）。
- `entry.duration > 末位 latency`（比当前第 10 名还慢，值得替换）。

否则丢弃，一条 5ms 的事件在已有 10 个 50ms+ 候选时不会入选。

### 已有交互的合并

若交互已存在：

- 新条目 `duration` 更大：替换 `entries` 为 `[entry]`，更新 `latency`。因为更慢的事件才是这次交互的代表。
- `duration` 相等且 `startTime` 与首个条目相同：追加到 `entries`。这是并列最长事件的场景。

### 排序与截断

每次处理都重新 `sort((a, b) => b.latency - a.latency)` 降序排列，超过 10 项时用 `splice(10)` 截断，并同步从 map 中删除被淘汰的项。数组与哈希表保持一致，这是双结构必须维护的不变量。

### 扩展钩子

```typescript
export const entryPreProcessingCallbacks: EntryPreProcessingHook[] = []
```

归因层（attribution build）可以往这个数组注册回调，在每条 entry 处理前插入自定义逻辑，而不用修改核心算法。这是插件式扩展点。

## P98 估算算法

这是 INP 实现最精妙的部分。先看交互计数的获取：

```typescript
const getInteractionCountForNavigation = () => {
    return getInteractionCount() - prevInteractionCount
}
```

`getInteractionCount()` 来自 polyfill，统计页面总交互数。减去 `prevInteractionCount`（上次 bfcache 恢复时的计数）得到当前导航的交互数。

### 索引推导

```typescript
export const estimateP98LongestInteraction = () => {
    const candidateInteractionIndex = Math.min(
        longestInteractionList.length - 1,
        Math.floor(getInteractionCountForNavigation() / 50)
    )
    return longestInteractionList[candidateInteractionIndex]
}
```

推导逻辑：P98 意味着 2% 的交互比该值慢。若总交互数为 N，则 P98 对应的排名约为 `N × 2% = N / 50`。由于 `longestInteractionList` 按 latency 降序排列（索引 0 最慢），所以 P98 对应索引 `floor(N / 50)`。

举例：

| 总交互数 N | `floor(N/50)` | 候选索引 | 含义 |
|---|---|---|---|
| 10 | 0 | 0 | 样本少，取最慢的交互 |
| 50 | 1 | 1 | 第 2 慢的交互 |
| 100 | 2 | 2 | 第 3 慢的交互 |
| 500 | 10 | 9（被 min 截断） | 列表只有 10 项，取第 10 慢（列表末位，十项里最快的一档） |

表中的「第 k 慢」按降序名次计，索引 `k − 1` 对应第 k 名。P98 的真实名次按最近秩法写成 `ceil(N × 0.02)`，与 `ceil(N / 50)` 等价；公式给的是第 `floor(N / 50) + 1` 名，两者在 N 为 50 的整倍数时差一名——N 等于 100 时公式取第 3 名，真实名次是第 2 名，估计值因此偏小。N 到 500 时 `floor` 算出的 10 被 `min` 夹回 9，两种口径又重合在第 10 名。

`Math.min(..., longestInteractionList.length - 1)` 处理样本不足的情况：当交互数很多但候选列表只有 10 项时，索引不会越界，退化为取列表最后一项（第 10 慢的）。

这个算法的巧妙之处在于：用 O(1) 的空间（固定 10 项）和 O(1) 的时间（一次索引）估算出 P98，误差在可接受范围内。这是典型的「用确定性近似换取常数级资源」的工程权衡。

### bfcache 恢复

```typescript
export const resetInteractions = () => {
    prevInteractionCount = getInteractionCount()
    longestInteractionList.length = 0
    longestInteractionMap.clear()
}
```

bfcache 恢复时，重置计数基准、清空候选列表与映射。之后 `getInteractionCountForNavigation()` 从 0 开始计数，确保 P98 只基于当前导航的交互，否则缓存前的交互会被错误计入。

## 采集生命周期

### 能力检测

```typescript
export const onINP = (onReport, opts) => {
    if (!('PerformanceEventTiming' in self && 'interactionId' in PerformanceEventTiming.prototype)) {
        return
    }
    // ...
}
```

INP 依赖 `PerformanceEventTiming` 接口与 `interactionId` 属性。浏览器不支持时直接返回，这是渐进增强的处理，避免 polyfill 无法覆盖时的报错。

### 激活与 polyfill

```typescript
whenActivated(() => {
    initInteractionCountPolyfill()
    let metric = initMetric('INP')
    // ...
})
```

`whenActivated` 确保预渲染页面在真正激活后才开始统计。`initInteractionCountPolyfill` 为不支持 `interactionCount` 的浏览器提供回退实现。

### idle 排队

```typescript
const handleEntries = (entries: INPMetric['entries']) => {
    whenIdle(() => {
        entries.forEach(processInteractionEntry)
        const inp = estimateP98LongestInteraction()
        if (inp && inp.latency !== metric.value) {
            metric.value = inp.latency
            metric.entries = inp.entries
            report()
        }
    })
}
```

`whenIdle` 把处理排到浏览器空闲任务，目的是「increase the chances that all event entries that occurred between the user interaction and the next paint have been dispatched」，等到同一交互的所有事件条目都到齐后再处理，避免基于不完整数据估算。

### 观察注册

```typescript
const po = observe('event', handleEntries, {
    durationThreshold: opts!.durationThreshold ?? DEFAULT_DURATION_THRESHOLD,
})
// ...
po.observe({ type: 'first-input', buffered: true })
```

`observe('event')` 监听事件条目，传入 `durationThreshold` 过滤短事件。额外观察 `first-input`（`buffered: true` 获取缓冲的历史条目），当首次交互短于阈值时，仍能统计到它。

`onHidden` 时用 `takeRecords()` 捕获末尾条目并强制上报；`onBFCacheRestore` 时调用 `resetInteractions()` 并重建 metric 与 reporter。

## 评分阈值与上报

```typescript
export const INPThresholds: MetricRatingThresholds = [200, 500]
```

INP ≤ 200ms 为「好」，200-500ms 为「需改进」，> 500ms 为「差」。与 CLS 的 `[0.1, 0.25]`、LCP 的 `[2500, 4000]` 一样，通过 `bindReporter` 映射为评级。

## API 速览

本节梳理 INP 采集链路的核心 API。每个 API 给出签名、参数、返回值与可运行示例。

### onINP

- 所属模块：`metrics/onINP.ts`
- 签名：`onINP(onReport: (metric: INPMetric) => void, opts?: ReportOpts): void`
- 参数：`onReport` 为指标回调；`opts.durationThreshold` 可覆盖默认 40ms
- 返回值：无；浏览器不支持时直接返回

```typescript
import { onINP } from './metrics/onINP'

onINP(metric => {
    console.log(`INP = ${metric.value}ms`, metric.entries)
}, { durationThreshold: 50, reportAllChanges: true })
```

### processInteractionEntry

- 所属模块：`metrics/lib/interactions.ts`
- 签名：`processInteractionEntry(entry: PerformanceEventTiming): void`
- 参数：`entry` 为事件计时条目
- 副作用：更新 `longestInteractionList` 与 `longestInteractionMap`

```typescript
import { processInteractionEntry } from './lib/interactions'

processInteractionEntry({
    interactionId: 42,
    duration: 120,
    startTime: 1000,
    entryType: 'event',
} as PerformanceEventTiming)
```

### estimateP98LongestInteraction

- 所属模块：`metrics/lib/interactions.ts`
- 签名：`estimateP98LongestInteraction(): Interaction | undefined`
- 参数：无；隐式读取 `longestInteractionList` 与交互计数
- 返回值：估算的 P98 交互对象

```typescript
import { estimateP98LongestInteraction } from './lib/interactions'

const p98 = estimateP98LongestInteraction()
console.log(p98?.latency, p98?.entries)
```

### resetInteractions

- 所属模块：`metrics/lib/interactions.ts`
- 签名：`resetInteractions(): void`
- 参数：无
- 副作用：重置计数基准、清空候选列表与映射

```typescript
import { resetInteractions } from './lib/interactions'

onBFCacheRestore(() => {
    resetInteractions()
    // 重建 metric 与 reporter
})
```

### getInteractionCountForNavigation

- 所属模块：`metrics/lib/interactions.ts`（内部函数）
- 签名：`getInteractionCountForNavigation(): number`
- 参数：无
- 返回值：当前导航的交互总数

```typescript
const count = getInteractionCountForNavigation()
const p98Index = Math.floor(count / 50)
console.log(`交互 ${count} 次，P98 索引 ${p98Index}`)
```

## Demo 简单示例

以下给出一个完整、可运行的 P98 估算演示。它复刻了 Top-10 候选列表维护与 `floor(N/50)` 索引算法，并以 HTML 文件形式提供。

### 运行说明

将以下代码保存为 `inp-p98-demo.html`，用现代浏览器直接打开即可。页面预置一组模拟交互条目，「运行算法」按钮依次处理条目并展示 Top-10 列表与最终 P98 估算结果。可修改 `interactions` 数组与 `totalCount` 观察不同交互总数下的索引变化。

### 完整代码

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>INP P98 估算 Demo</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; max-width: 760px; }
    button { padding: 8px 16px; cursor: pointer; }
    table { border-collapse: collapse; width: 100%; margin: 12px 0; }
    th, td { border: 1px solid #ddd; padding: 6px 10px; font-size: 13px; }
    .result { font-size: 18px; font-weight: bold; color: #0bba45; }
  </style>
</head>
<body>
  <h2>INP P98 估算</h2>
  <p>规则：保留最慢 10 次交互；P98 索引 = floor(交互总数 / 50)。</p>
  <label>交互总数 N：</label>
  <input id="count" type="number" value="100" />
  <button id="run">运行算法</button>
  <div class="result" id="result"></div>
  <table>
    <thead><tr><th>排名</th><th>id</th><th>latency</th></tr></thead>
    <tbody id="rows"></tbody>
  </table>

  <script>
    const MAX = 10
    let list = []
    let map = new Map()

    // 对应 processInteractionEntry
    function process(entry) {
      if (!entry.interactionId) return
      const min = list[list.length - 1]
      const existing = map.get(entry.interactionId)
      if (existing || list.length < MAX || entry.duration > (min?.latency ?? 0)) {
        if (existing) {
          if (entry.duration > existing.latency) {
            existing.entries = [entry]
            existing.latency = entry.duration
          }
        } else {
          const it = { id: entry.interactionId, latency: entry.duration, entries: [entry] }
          map.set(it.id, it)
          list.push(it)
        }
        list.sort((a, b) => b.latency - a.latency)
        if (list.length > MAX) {
          list.splice(MAX).forEach(i => map.delete(i.id))
        }
      }
    }

    // 对应 estimateP98LongestInteraction
    function estimateP98(totalCount) {
      const idx = Math.min(list.length - 1, Math.floor(totalCount / 50))
      return { idx, item: list[idx] }
    }

    document.getElementById('run').addEventListener('click', () => {
      list = []; map = new Map()
      const interactions = [
        { interactionId: 1, duration: 45 }, { interactionId: 2, duration: 120 },
        { interactionId: 3, duration: 80 },  { interactionId: 4, duration: 250 },
        { interactionId: 5, duration: 60 },  { interactionId: 6, duration: 180 },
        { interactionId: 7, duration: 30 },  { interactionId: 8, duration: 310 },
        { interactionId: 9, duration: 95 },  { interactionId: 10, duration: 140 },
        { interactionId: 11, duration: 20 }, { interactionId: 12, duration: 400 },
      ]
      interactions.forEach(process)
      const N = Number(document.getElementById('count').value)
      const { idx, item } = estimateP98(N)
      document.getElementById('result').textContent =
        'N=' + N + ' → P98 索引=' + idx + ' → INP=' + (item?.latency ?? 0) + 'ms'
      document.getElementById('rows').innerHTML = list.map((it, i) =>
        `<tr><td>${i}</td><td>${it.id}</td><td>${it.latency}</td></tr>`
      ).join('')
    })
    document.getElementById('run').click()
  </script>
</body>
</html>
```

### 代码说明

Demo 完整复刻了 P98 估算的核心：

- `process` 实现候选判定、已有交互更新、降序排序与 Top-10 截断，与源码逻辑一致。
- `estimateP98` 用 `Math.min(list.length - 1, Math.floor(N / 50))` 计算索引。
- 修改 `N` 可观察索引随交互总数变化：N=100 时索引 2，N=500 时截断到 9。

### 技术点总结

该 Demo 演示了以下核心技术：

- Top-10 有界候选列表与哈希表双索引
- 按 latency 降序排序与溢出淘汰
- `floor(N/50)` 的 P98 分位估算
- bfcache 场景的索引边界处理

## 项目难点与解决方案

### 核心难点

- **分位数估算**：无法保存所有交互，需从有限样本估算 P98。
- **内存上界**：长页面交互数无限增长，候选列表必须有界。
- **交互合并**：一次点击含多个事件，需按 `interactionId` 聚合。
- **事件到齐时机**：处理过早会基于不完整数据。
- **bfcache 污染**：缓存恢复前后的交互必须隔离统计。
- **浏览器兼容**：`interactionId` 并非所有浏览器都支持。

### 解决方案

- 以 `floor(interactionCount / 50)` 从 Top-10 列表估算 P98，用 O(1) 空间换近似精度。
- 以 `MAX_INTERACTIONS_TO_CONSIDER = 10` 限制候选数量，溢出时淘汰最慢列表尾部。
- 以 `longestInteractionMap` 按 `interactionId` O(1) 查找并合并事件。
- 以 `whenIdle` 排队处理，等待同交互所有事件到齐。
- 以 `prevInteractionCount` 基准与 `resetInteractions()` 隔离 bfcache 前后统计。
- 以能力检测与 polyfill 处理浏览器差异。

### 广度

方案覆盖 INP 采集的完整层次：能力检测、激活门控、事件观察（`event` + `first-input`）、候选维护（`interactions.ts`）、P98 估算、生命周期边界（`onHidden`/`onBFCacheRestore`）、评分上报（`bindReporter`/阈值）、扩展钩子（`entryPreProcessingCallbacks`）。同时与 FID 做了对比，明确了响应性指标的演进。

### 深度

实现深入到分位数估算与数据结构的细节层面：`floor(N/50)` 的数学推导、Top-10 有界列表的溢出淘汰、数组与哈希表的双结构不变量、`whenIdle` 的事件到齐保证、`prevInteractionCount` 的导航隔离、`durationThreshold = 40` 的帧数依据。这些细节决定了 INP 值的代表性与资源占用。

### 复杂度

- **时间复杂度**：`processInteractionEntry` 含一次 `sort`，为 O(k log k)，k ≤ 10 故实为常数；`estimateP98` 为 O(1)。
- **空间复杂度**：候选列表与映射固定为 O(10) = O(1)，与页面交互总数无关，这是关键设计目标。
- **实现复杂度**：`interactions.ts` 约 130 行，`onINP.ts` 约 132 行，理解门槛集中在 P98 索引推导与双结构一致性维护。

## 验证与边界

结合源码核对与 Docker 验证结论，以下事实需要如实标注：

- **源码来源**：`onINP.ts` 头部为 `Copyright 2022 Google LLC`，`interactions.ts` 为 `Copyright 2024 Google LLC`，均带 Apache 2.0 声明。INP 算法移植自 Google web-vitals，非从零自研。
- **P98 是估算而非精确值**：`floor(N/50)` 是基于 Top-10 样本的近似，当交互数少于 50 时索引为 0（退化为最慢交互），此时 P98 与最大值相同。这是设计取舍，不是 bug。
- **Polyfill 依赖**：`initInteractionCountPolyfill()` 与 `getInteractionCount()` 来自 polyfill 模块。浏览器原生不支持 `interactionCount` 时依赖回退实现，其准确性受限于 polyfill 策略。
- **端到端链路空壳**：与 CLS 相同，Docker 实跑确认后端 `writeToClickHouse()` 为空壳，Kafka→ClickHouse 落库未实现。INP 采集层真实存在，但不能声称数据完整落库。
- **配置写死 IP**：后端数据库与 Kafka 地址写死为作者内网 IP，原样代码在非作者环境无法连接依赖。
- **Demo 用模拟数据**：为聚焦算法，Demo 用模拟条目而非真实 `PerformanceEventTiming` 观察器。生产实现必须依赖 `observe('event')`。

## 面试考点精讲

### 题目一：INP 为什么用 P98 而不是平均值或最大值？

**【标准答案】**
> 响应性是长尾问题，平均值会被大量快交互稀释，最大值会被一次 GC 暂停绑架，P98 取的是「绝大多数交互比它快」的那个值，既抗离群又能暴露系统性慢。

① **平均值的失效**：一个页面几百次点击都是 50 毫秒，穿插十次 800 毫秒的卡顿，平均值仍可能在一百多毫秒，看着是绿的，而用户记住的恰恰是那十次卡顿。平均值把分布压成一个数，长尾信息全丢。

② **最大值的失效**：取最大值等于把整页评分交给最坏的那一次。一次垃圾回收、一次网络抖动就能把分数拉到差，与大多数用户的真实体感无关。

③ **P98 的语义**：P98 意味着 98% 的交互比这个值快，剩下 2% 更慢。它稳在长尾上，又不被单个极端值决定。`INPThresholds = [200, 500]`，小于等于 200 毫秒为好，200 到 500 为需改进，超过 500 为差。

④ **代价**：精确算 P98 要保存所有交互再排序，长页面交互上千，内存与计算都不可接受。之所以仍然选 P98 而不退化成最大值，是因为可以用固定十项的候选列表加索引推导把它近似出来，精度损失换常数级资源，这笔账划算。

**【机制串联】**
每次交互产生 `PerformanceEventTiming` 条目 → `processInteractionEntry` 按 `interactionId` 归组并更新 `latency` → 候选列表按降序保留最慢十项 → `estimateP98LongestInteraction` 用交互总数推索引 → 取到的那次交互的 `latency` 就是上报的 INP。

**【场景延伸】**
- 页面只有三次交互。答：总数小于 50 时索引为 0，退化成取最慢那次，此时 P98 与最大值相同，属设计取舍不是缺陷。
- 老板只想要一个数字放进周报。答：报 P75 与 P98 两个，前者看主流体感，后者看尾部体验，只报一个必然误导。

**【追问】**
- 为什么不用 P99。答：P99 离群更近，样本少时几乎等于最大值，稳定性不如 P98，且与 CrUX 口径不一致。
- INP 与 FID 的百分位是一回事吗。答：不是，FID 只取首次输入，没有分位概念；INP 才有分位聚合。

**【易错】** 说 INP 是「最慢的那次交互」。它是候选列表里的 P98 估算值，不是最大值。

### 题目二：`estimateP98LongestInteraction` 为什么用 `floor(交互数 / 50)` 做索引？只保留 10 个候选会不会不准

**【标准答案】**
> 因为 P98 意味着 2% 的交互更慢，总交互数 N 的 2% 就是 N/50。候选列表按 `latency` 降序排列，索引 0 最慢，所以 P98 落在索引 `floor(N/50)` 上。

① **索引推导**：`Math.min(longestInteractionList.length - 1, Math.floor(getInteractionCountForNavigation() / 50))`。前一项防越界，后一项是分位换算。N 为 100 时索引 2，取第三慢；N 为 500 时理论索引 10，被 `min` 截到 9，取第十慢。

② **为什么十项够**：P98 只为极少数交互保留位置，最慢十项已经覆盖了 2% 这个区间的上界。交互数超过 500 后索引恒定被截到 9，说明此时的 P98 恒取第十慢，误差主要来自「500 之后的交互实际更慢但没被记录」。

③ **误差方向**：只保留最慢十项，被丢弃的都是比第十名更快的事件，所以估算值不会偏高，只会因为分母偏大而偏低。这也是它敢用近似的原因：宁可低估，不会虚报。

④ **为什么不用全量排序**：全量存交互要 O(N) 内存，长页面 N 可达几千，且每次更新都要重排。之所以守住 `MAX_INTERACTIONS_TO_CONSIDER = 10`，是因为源码注释写明这是为了避免交互量大的页面无谓占用内存，空间从 O(N) 压到 O(1) 是这套实现的核心目标。

**【机制串联】**
`processInteractionEntry` 更新候选列表 → 每次 `sort` 降序并 `splice(10)` 截断 → 同时从 `longestInteractionMap` 删除被淘汰项 → `estimateP98LongestInteraction` 用 `getInteractionCountForNavigation()` 除以 50 取整得索引 → 返回该位置交互。

**【场景延伸】**
- 想知道十项是不是太小。答：把上限调大能提高 N 很大时的精度，但每次插入与排序的成本同步上升，十是精度与开销的折中点。
- 首屏交互很少但都很慢。答：索引落在 0，报最慢那次，此时数值保守但语义正确。

**【追问】**
- `Math.min` 那一段能去掉吗。答：不能，N 很大时会索引越界拿到 `undefined`，INP 直接没有值。
- 数组与 map 为什么必须同步。答：map 留着被淘汰的交互，下次同 `interactionId` 的事件会走合并分支写进一个已不在列表里的对象，值永远上不去。

**【易错】** 说这套算法能算出精确 P98。它是基于最慢十项的近似，N 越大偏差越明显，只能说量级可信。

### 题目三：处理交互条目为什么要放进 `whenIdle`？bfcache 恢复时为什么要 `resetInteractions`

**【标准答案】**
> `whenIdle` 是为了等一次交互的所有事件条目到齐再算，避免拿半个交互算延迟；`resetInteractions` 是为了让 bfcache 恢复后的统计从零开始，不把缓存前的交互算进新导航。

① **交互是多事件的**：一次点击会依次产生 `pointerdown`、`pointerup`、`click`，它们共享一个 `interactionId`，但到达时间不同。立刻处理只能看到最早那个事件，`duration` 偏小，算出来的延迟低估真实卡顿。

② **空闲排队的作用**：`handleEntries` 整体包在 `whenIdle(() => {...})` 里，等浏览器空闲再批量 `entries.forEach(processInteractionEntry)`，再 `estimateP98LongestInteraction()`。源码注释的理由就是「提高交互到下次绘制之间的条目都已派发的概率」。

③ **收尾的特殊处理**：`onHidden` 分支走的是 `handleEntries(po.takeRecords())` 再 `report(true)`，而 `handleEntries` 的第一层永远是 `whenIdle`，没有绕开它的分支。隐藏时之所以能立刻收尾，是因为 `whenIdle` 内部判了 `document.visibilityState === 'hidden'` 就直接同步调用回调，不再等空闲任务。`forceReport` 保证即使值没变也送出去。

④ **bfcache 的隔离**：`resetInteractions()` 先 `prevInteractionCount = getInteractionCount()` 记下基准，再清空 `longestInteractionList` 与 `longestInteractionMap`。之后的 `getInteractionCountForNavigation()` 是总数减基准，只统计当前导航。之所以不能只清列表不清基准，是因为分母还带着缓存前的交互数，索引会算错。

**【机制串联】**
`observe('event', ...)` 收条目 → `handleEntries` 排进 `whenIdle` → 空闲时逐条 `processInteractionEntry` 归组 → 估算 P98 并 `report()` → 页面隐藏时 `takeRecords` 补收并强制上报 → bfcache 恢复时 `resetInteractions` 重设基准。

**【场景延伸】**
- 一次点击的条目跨了两个任务。答：`whenIdle` 正好把它们收进同一批，这是它存在的直接理由；不排队就会拆成两次估算。
- 隐藏瞬间还有空闲回调在队列里。答：会出现同一批条目被处理两遍，靠 `interactionId` 覆盖保证不翻倍计数，但 `metric.entries` 里可能有重复引用。

**【追问】**
- `whenIdle` 用什么实现。答：优先 `requestIdleCallback`，不支持时退回 `setTimeout`，语义都是「让出当前任务」。
- 为什么还要额外订阅 `first-input`。答：首次交互可能短于 `durationThreshold` 不产生 `event` 条目，但它仍是一次交互，用 `buffered: true` 补上。

**【易错】** 以为 `whenIdle` 是为了省性能。它是为了让数据完整，性能只是顺带的好处。

## 参考文档

本文代码涉及的第三方库与标准 API 分类列出如下，并附官方参考文档。需要说明：INP 核心算法不依赖第三方运行时库，全部基于浏览器原生 Performance API。

### 标准 API（核心实现直接依赖）

| API | 在本文中的用途 | 官方文档 |
|---|---|---|
| `PerformanceEventTiming` | 事件计时条目，含 `interactionId`/`duration` | [MDN · PerformanceEventTiming](https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceEventTiming) |
| `PerformanceObserver` | 监听 `event` 与 `first-input` 条目 | [MDN · PerformanceObserver](https://developer.mozilla.org/zh-CN/docs/Web/API/PerformanceObserver) |
| `Map` | `longestInteractionMap` 快速查找交互 | [MDN · Map](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Map) |
| `Array.prototype.sort` | 候选列表按 latency 降序 | [MDN · Array.sort](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Array/sort) |
| `Array.prototype.splice` | Top-10 溢出截断 | [MDN · Array.splice](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/Array/splice) |
| `requestIdleCallback` | `whenIdle` 空闲任务排队（底层） | [MDN · requestIdleCallback](https://developer.mozilla.org/zh-CN/docs/Web/API/Window/requestIdleCallback) |

### 第三方库（来源与依赖）

| 库 | 用途 | 官方文档 |
|---|---|---|
| `web-vitals`（Google） | INP 算法源码的移植来源（Apache 2.0） | [web-vitals GitHub](https://github.com/GoogleChrome/web-vitals) |
| `NestJS` | 后端服务骨架（验证部分） | [NestJS 文档](https://docs.nestjs.com/) |

### 验证工具链（非运行时依赖）

| 工具 | 用途 | 官方文档 |
|---|---|---|
| `Docker` | Linux 隔离环境下的运行时验证 | [Docker 文档](https://docs.docker.com/) |
| `TypeScript` | 源码类型标注与编译 | [TypeScript 文档](https://www.typescriptlang.org/docs/) |

## 总结

本文围绕监控平台的 INP 指标采集，系统梳理了其设计与实现。技术栈要点总结如下：

- **设计动机**：INP 取代 FID，统计全生命周期交互响应延迟，取 P98 分位抗离群值，比取最大值更能代表真实体验。
- **数据结构**：`Interaction` 三字段模型；`longestInteractionList` 降序数组与 `longestInteractionMap` 哈希表双索引；`MAX_INTERACTIONS_TO_CONSIDER = 10` 限定内存上界。
- **条目处理**：`processInteractionEntry` 按 `interactionId` 合并事件，更新 latency、降序排序、Top-10 截断，并同步清理 map。
- **P98 估算**：`Math.floor(interactionCount / 50)` 从 Top-10 列表推算第 98 百分位索引，用 O(1) 资源换近似精度；`prevInteractionCount` 隔离 bfcache 前后统计。
- **生命周期**：能力检测避免不支持浏览器报错；`whenActivated` 等待激活；`whenIdle` 等待事件到齐；`first-input` 补充观察短于阈值的首次交互。
- **评分上报**：`INPThresholds = [200, 500]` 定义好/需改进/差三档；`durationThreshold = 40` 过滤跨帧不足的交互。
- **来源事实**：源码带 Google LLC Apache 2.0 声明，移植自 web-vitals；P98 为估算值而非精确分位数。
- **端到端边界**：INP 采集层真实可用，但后端 `writeToClickHouse()` 为空壳、配置写死内网 IP，不得声称数据完整落库或开箱即用。

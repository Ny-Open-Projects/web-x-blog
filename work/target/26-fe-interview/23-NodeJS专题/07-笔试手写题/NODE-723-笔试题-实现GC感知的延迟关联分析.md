---
title: [NODE-723] 笔试题——实现 GC 停顿与请求延迟的关联分析？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-723：手写 GC 延迟关联

**需求与边界**：
- 需求：验证 P99 毛刺是否 GC 引起（NODE-635）——① perf_hooks PerformanceObserver 监听 GC（gc:minor/major + duration）；② 请求延迟采样对齐（同时间窗关联）；③ 归因输出（毛刺窗口内 major GC 占比——相关性证据）。
- 边界：① PerformanceObserver buffered（不丢事件）；② 关联窗口容差（GC 结束后 50ms 内完成的请求延迟归因）；③ 输出统计（毛刺请求中 GC 相关占比）。

**答**：
```javascript
import { PerformanceObserver, constants } from 'perf_hooks';
// GC 条目的 kind 是 perf_hooks 的常量（数字），转成文本
const GC_KIND = {
  [constants.NODE_PERFORMANCE_GC_MINOR]: 'minor',
  [constants.NODE_PERFORMANCE_GC_MAJOR]: 'major',
  [constants.NODE_PERFORMANCE_GC_INCREMENTAL]: 'incremental',
};
function gcCorrelation() {
  const gcEvents = [], reqLatencies = [];
  const inWindow = (s, g) =>                          // 窗口容差：请求在 GC 期间、或 GC 结束后 50ms 内完成
    s.endTs >= g.start && s.endTs <= g.start + g.dur + 50;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries())
      gcEvents.push({ start: e.startTime, dur: e.duration, kind: GC_KIND[e.detail?.kind] });   // minor/major
  }).observe({ entryTypes: ['gc'], buffered: true });  // buffered 不丢
  function sampleRequest(id, ms, endTs) { reqLatencies.push({ id, ms, endTs }); }
  function correlate(thresholdMs = 500) {
    const spikes = reqLatencies.filter(r => r.ms > thresholdMs);
    const attributed = spikes.filter(s => gcEvents.some(g => inWindow(s, g)));
    const majorCount = attributed.filter(s => gcEvents.some(g => g.kind === 'major' && inWindow(s, g))).length;
    const gcShare = spikes.length ? attributed.length / spikes.length : 0;
    return {
      spikeCount: spikes.length,
      gcAttributed: attributed.length,
      gcShare,
      majorShare: attributed.length ? majorCount / attributed.length : 0,   // 归因到 GC 的毛刺里 major 的占比（调优依据）
      verdict: gcShare > 0.6 ? 'GC_DRIVEN' : 'OTHER',  // >60% 毛刺 GC 相关 → GC 调优
    };
  }
  return { sampleRequest, correlate };
}
```

**评分点**:
- PerformanceObserver buffered 监听 GC（不丢事件）。
- 时间窗关联（GC 结束后 50ms 容差——NODE-635 归因）。
- major/minor 区分（调优方向不同）。
- 占比量化 verdict（>60% GC 相关 → 调优有依据）。

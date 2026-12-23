---
title: [NODE-918] 笔试题——实现灰度观测数据采集管道（版本维度全量采集）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-918：手写观测管道

**需求与边界**：
- 需求：灰度观测管道——① 版本维度全量采集（指标/日志/trace——label）；② 采集的分级（canary 全量/stable 采样）；③ 采集管道的背压（NODE-636）；④ 采集完整性（100%）。
- 边界：① canary 全量采集的必要性（灰度判定需要精确数据——OPS-203）；② 采集管道故障的降级（本地缓冲）；③ 采集的隐私（NODE-698）。

**答**：
```javascript
async function grayObservabilityPipeline(release) {
  const rate = (v) => v === 'canary' ? 1.0 : 0.1;     // canary 全量（OPS-203）
  const queue = [];                                   // 背压缓冲（NODE-636）
  const localBuffer = createLocalBuffer(`obs-${release.id}`);   // 故障本地缓冲
  try {
    for await (const item of telemetrySource(rate)) {
      if (queue.length >= 50_000) throw new Error('BACKPRESSURE_OVERFLOW');   // 背压上限（NODE-636）
      queue.push({ ...item, version: BUILD.commit, gray: bucketOf(item, release) });   // label 注入（OPS-216）
      if (queue.length >= 100) await sink(queue.splice(0));   // 批量落库
    }
    if (queue.length) await sink(queue.splice(0));       // 尾部 flush
  } catch (e) {
    await localBuffer.persist(queue.splice(0), e);       // 管道故障本地缓冲（降级）
    throw e;
  }
}
```

**评分点**:
- canary 全量/stable 采样（OPS-203）。
- label 注入（版本+灰度桶——OPS-216）。
- 管道背压 + 故障本地缓冲（NODE-636）。
- 隐私（NODE-698）。

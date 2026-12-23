---
title: [NODE-1024] 笔试题——实现租户 SLA 报告聚合（分层→全景）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1024：手写报告聚合

**需求与边界**：
- 需求：报告聚合——① 分层报告聚合；② 全景看板；③ 公平性；④ 报告的消费。
- 边界：① 分层聚合；② 公平性；③ 报告。

**答**：
```javascript
async function tenantSlaAggregate(month) {
  const byTier = await Promise.all(Object.keys(TENANT_TIERS).map(t =>
    tenantSlaBoard(t, month)));                        // 分层
  const fairness = await tenantFairnessCheck();        // 公平性
  const report = {
    byTier, fairness,
    overall: weightedAverage(byTier, { by: 'tier', weights: TENANT_TIERS }),   // 加权
    drill: (t) => tenantDetail(t),                     // 下钻
  };
  return { report, archive: await archiveSlaReport(report) };   // 消费（OPS-248）：等归档落地再返回
}
```

**评分点**:
- 分层聚合 + 加权。
- 公平性。
- 消费归档（OPS-248）。

---
title: [NODE-1027] 笔试题——实现多服务 SLA 报告聚合（SLA 全景）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1027：手写全景聚合

**需求与边界**：
- 需求：全景聚合——① 多服务报告聚合；② 全景看板；③ 跨服务一致性；④ 报告的消费。
- 边界：① 聚合的完整性；② 一致性；③ 报告。

**答**：
```javascript
async function multiServiceSlaAggregate(services, month) {
  const byService = await Promise.all(services.map(s => slaTracking(s, month)));   // 
  const overall = weightedAverage(byService, { by: 'traffic' });   // 加权
  const consistency = await crossServiceSlaCheck(depsGraph);   // 一致性
  return { byService, overall, consistency,
    drill: (s) => slaDetail(s), archive: await archiveSlaReport(byService) };   // ：等归档落地再返回
}
```

**评分点**:
- 多服务聚合 + 加权。
- 跨服务一致性。
- 消费归档（OPS-248）。

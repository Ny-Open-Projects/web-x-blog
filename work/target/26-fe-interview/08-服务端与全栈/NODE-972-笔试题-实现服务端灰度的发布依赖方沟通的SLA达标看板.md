---
title: [NODE-972] 笔试题——实现沟通 SLA 达标看板（分级达标率）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-972：手写沟通看板

**需求与边界**：
- 需求：沟通看板（/972）——① 分级达标率；② 消费方维度（各消费方达标——）；③ 趋势与违约；④ 下钻。
- 边界：① 达标率口径；② 消费方的 ack 率；③ 报告。

**答**：
```javascript
async function commSlaBoard(month) {
  const byTier = await slaByTier(month);               // 分级达标
  const byConsumer = await slaByConsumer(month);       // 消费方维度
  const ackRate = await ackRateByConsumer(month);      // ack 率
  return { byTier, byConsumer, ackRate,
    breaches: breaches(month), trend: vsLastMonth(byTier),   // 违约
    drill: (c) => commDetail(c) };                     // 下钻
}
```

**评分点**:
- 分级达标 + ack 率（/864）。
- 违约清单。
- 下钻。

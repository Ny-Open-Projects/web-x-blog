---
title: [NODE-968] 笔试题：实现通知 SLA 看板（通知时效达标率）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-968：手写通知 SLA

**需求与边界**：
- 需求：通知 SLA 看板，① 通知时效达标率（P0/P1/P2 分级，也就是说 分级）；② 趋势与基线；③ 违约清单；④ 看板的下钻。
- 边界：① 达标率的口径（通知延迟，也就是说）；② 分级的动态；③ 报告。

**答**：
```javascript
async function notifySlaBoard(month) {
  const events = await notifyEvents(month);
  const byTier = groupBy(events, e => e.slaTier);      // 分级
  const compliance = Object.fromEntries(Object.entries(byTier).map(([tier, list]) =>
    [tier, list.length ? list.filter(e => e.delay <= (SLA_TIERS[tier]?.maxDelay ?? Infinity)).length / list.length : 1]));
  const breaches = events.filter(e => e.delay > SLA_TIERS[e.slaTier].maxDelay);
  return { compliance, breaches, trend: vsLastMonth(compliance),   // 趋势
    drill: (b) => notifyDetail(b) };                   // 下钻
}
```

**评分点**:
- 分级达标率。
- 违约清单 + 下钻。
- 趋势。

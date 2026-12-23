---
title: [NODE-985] 笔试题——实现 SLA 降级模式评估（降级对 SLA 的影响）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-985：手写降级评估

**需求与边界**：
- 需求：降级评估（NODE-778/NODE-985）——① 降级对 SLA 指标的影响（降级期间的 SLA 判定——降级值是否算违约）；② 降级模式分级（哪些降级豁免 SLA——OPS-329 声明）；③ 评估的报告；④ 评估的审计（OPS-273）。
- 边界：① 降级的豁免声明（OPS-329 降级矩阵声明 SLA 豁免）；② 降级期间的指标标记（NODE-690）；③ 评估的消费（SLA 变更）。

**答**：
```javascript
// 指标默认「超过 SLO 算违约」（延迟类）；可用性这类指标在定义里标 lowerIsBetter，低于 SLO 才算违约
const breached = (m, v) => (m.lowerIsBetter ? v < m.slo : v > m.slo);
async function degradedSlaAssessment(degradation, sla) {
  const exempt = degradationMatrix[degradation.type]?.slaExempt ?? false;   // 豁免声明（OPS-329）
  const metrics = await metricsDuring(degradation.window);
  const impacted = sla.metrics                              // 降级期间违约（豁免除外）
    .filter(m => breached(m, metrics[m.key]))
    .map(m => ({ ...m, actual: metrics[m.key], degradedPeriod: true }));   // 降级期间的指标标记（NODE-690）
  const verdict = exempt ? 'SLA_EXEMPT（OPS-329 声明）' : impacted.length ? 'BREACH' : 'OK';
  await audit({ degradation: degradation.type, sla: sla.id, exempt, impacted, verdict });   // 评估的审计（OPS-273）
  return { exempt, impacted, verdict,
    propose: !exempt && impacted.length ? await slaChangeFlow(sla, { adjust: impacted }) : null };   // SLA 变更：真违约才提
}
```

**评分点**:
- 降级豁免声明（OPS-329）。
- 降级期间指标标记（NODE-690）。
- SLA 变更提案。

---
title: [NODE-955] 笔试题——实现发布 SLA 承诺跟踪（依赖方 SLA 达标）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-955：手写 SLA 跟踪

**需求与边界**：
- 需求：SLA 跟踪——① 依赖方 SLA 定义（可用性/延迟承诺）；② 实际达标跟踪（月度达标率——聚合）；③ 违约的处置（SLA 条款）；④ SLA 报告。
- 边界：① SLA 的双端口径（快照）；② 违约的归因（叙事）；③ 报告的分发。

**答**：
```javascript
async function slaTracking(consumer, month) {
  const actual = await metrics.monthly(consumer, month);   // 实际达标
  const breaches = actual.filter(m => m.compliance < m.slo.compliance);   // 违约
  const compliance = actual.length ? actual.reduce((s, m) => s + m.compliance, 0) / actual.length : 1;   // 月度达标率：各指标平均
  const report = await slaReportPdf(consumer, month, { compliance, breaches });   // 报告（签名快照）
  return {
    compliance, met: breaches.length === 0, breaches,
    per: breaches.map(b => ({ metric: b.key, actual: b.compliance, slo: b.slo.compliance,
      narrative: `${b.key} 实际 ${pct(b.compliance)}，承诺 ${pct(b.slo.compliance)}；归因：${b.cause ?? '待归因'}` })),   // 归因叙事
    report,
    action: breaches.length ? '按 SLA 条款处置' : null,   // 违约的处置
  };
}
const pct = (x) => (x * 100).toFixed(2) + '%';
```

**评分点**:
- SLA 定义与达标跟踪。
- 违约处置。
- 报告签名快照。
- 归因叙事。

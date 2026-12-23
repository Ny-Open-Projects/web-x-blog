---
title: [NODE-997] 笔试题——实现 SLA 合规审计（SLA 体系的审计）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-997：手写 SLA 审计

**需求与边界**：
- 需求：SLA 审计（OPS-289）——① SLA 体系审计项（承诺 vs 实际/报告 vs 数据/预算 vs 冻结）；② 审计的自动化（跑数据——OPS-289）；③ 审计的闭环（发现→修复——OPS-227）；④ 审计的报告。
- 边界：① 审计项的来源（事故/合规——OPS-289）；② 审计的周期（月度——OPS-289）；③ 审计的报告。

**答**：
```javascript
async function slaAudit(opts) {
  // await 不能写在参数默认值里，挪进函数体
  const { reports = await allReports(), burnouts = await allBurnouts(), breaches = await openBreaches() } = opts ?? {};
  const checks = [                                   // 审计项的来源：事故 / 合规沉淀（OPS-289）
    { name: 'slo-strict-than-sla', run: sloSlaAlignment },   // 
    { name: 'report-replicable', run: () => verifyReplication(reports) },   // OPS-284
    { name: 'budget-freeze-executed', run: () => freezeExecuted(burnouts) },   // 
    { name: 'breach-tracked', run: () => breachesClosed(breaches) },   // 
  ];
  const results = await Promise.all(checks.map(async (c) => {   // 跑数据自动化（OPS-289）：一项跑挂了算这项不通过，别让整轮审计没有结论
    try { return { name: c.name, ok: true, ...(await c.run()) }; }
    catch (e) { return { name: c.name, ok: false, error: String(e) }; }
  }));
  const failures = results.filter(r => !r.ok);
  const report = { at: Date.now(), results, failures };  // 审计的报告
  await audit({ slaAudit: true, ...report });           // 审计（OPS-220）
  return { ...report, fixes: failures.map(f => ({ check: f.name, ...fixOf(f) })) };   // 闭环（OPS-227）
}
// 审计的周期：月度（OPS-289）
function scheduleSlaAudit(cron) { cron('0 3 1 * *', () => slaAudit()); }
```

**评分点**:
- 四项审计（SLO 对齐/可复核/冻结执行/违约跟踪）。
- 跑数据自动化（OPS-289）。
- 闭环（OPS-227）。

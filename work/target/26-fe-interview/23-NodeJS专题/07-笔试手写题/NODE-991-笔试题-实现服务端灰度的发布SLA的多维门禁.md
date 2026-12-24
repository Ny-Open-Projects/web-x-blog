---
title: [NODE-991] 笔试题——实现 SLA 多维门禁（发布前 SLA 达标检查）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-991：手写 SLA 门禁

**需求与边界**：
- 需求：SLA 门禁（OPS-229）——① 发布前 SLA 达标检查（当前达标率）；② 预算检查；③ 降级预案检查；④ 门禁的分级（OPS-229）。
- 边界：① 达标检查的窗口（近 7 天）；② 预算检查；③ 门禁的豁免（OPS-229）。

**答**：
```javascript
async function slaGates(release) {
  const checks = [
    { name: 'compliance-7d', run: async () => (await recentCompliance(release.sla, 7)) >= release.sla.compliance, level: 'block' },   // 达标：直接比承诺值（边界① 近 7 天窗口）
    { name: 'budget-remaining', run: async () => (await errorBudget(release.slo, 30)).remaining > 0, level: 'block' },   // 预算
    { name: 'degrade-matrix', run: () => degradeMatrixCovers(release.sla), level: 'warn' },   // 降级预案
  ];
  const fails = [];
  for (const c of checks) {
    try { if (!(await c.run())) fails.push(c); }       // 门禁的分级（OPS-229）：block 拦发布，warn 只提醒
    catch (e) { fails.push({ ...c, error: String(e) }); }   // 检查本身出错：按不通过处理，不能静默放行
  }
  const blocking = fails.filter(f => f.level === 'block');
  const waived = blocking.length > 0 && release.waiver?.valid === true;   // 门禁的豁免（OPS-229）
  return { pass: blocking.length === 0 || waived, waived, fails,
    // 只有「确实被 block 且没有有效豁免」才需要走审批；
    // 用布尔判断而不是 `blocking.length &&`，否则会返回 0 而不是 null
    waiver: blocking.length > 0 && !waived ? requireWaiver(release) : null };
}
```

**评分点**:
- 达标 + 预算 + 降级三维门禁。
- 分级 + 豁免（OPS-229）。

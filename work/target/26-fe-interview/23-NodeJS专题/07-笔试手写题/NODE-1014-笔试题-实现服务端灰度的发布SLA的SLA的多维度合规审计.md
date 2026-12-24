---
title: [NODE-1014] 笔试题——实现 SLA 多维度合规审计（五维扩展版）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1014：手写多维合规

**需求与边界**：
- 需求：多维合规——① 五维扩展（+租户公平/跨服务一致）；② 审计自动化（OPS-289）；③ 闭环（OPS-227）；④ 报告。
- 边界：① 七项审计（+ 1000 + 1004）；② 周期（OPS-289）；③ 闭环（OPS-227）。

**答**：
```javascript
async function slaAuditExtended() {
  const checks = [
    ...baseChecks(),                                   // 五项
    { name: 'tenant-fairness', run: tenantFairnessCheck },   // 
    { name: 'cross-service-math', run: () => crossServiceSlaCheck(depsGraph) },   // ：要带上依赖图
    { name: 'degrade-alignment', run: slaDegradeAlignment },   // SCN-1010
  ];
  const failures = (await Promise.all(checks.map(c => c.run()))).filter(r => !r.ok);
  audit({ slaAudit: 'extended', failures });           // 审计（OPS-289）
  // 闭环要拿到真正的改进项数组：
  // improvementLoop 是 async（NODE-1002），不 await 拿到的是 Promise；
  // 且它返回 { improvements, trend }，字段名也不是 improvements。
  const { improvements } = await improvementLoop(failures);
  return { failures, improvements };   // 闭环（OPS-227）
}
```

**评分点**:
- 七项审计（基础五项 + 租户公平 + 跨服务 + 降级对齐）。
- 闭环复用（OPS-227）。

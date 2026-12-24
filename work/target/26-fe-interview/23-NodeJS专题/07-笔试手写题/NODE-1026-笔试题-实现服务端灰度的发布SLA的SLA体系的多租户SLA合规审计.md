---
title: [NODE-1026] 笔试题——实现租户 SLA 合规审计（租户维度扩展）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1026：手写租户合规

**需求与边界**：
- 需求：租户合规——① 租户维度扩展（+ 1000/1014）；② 审计自动化（OPS-289）；③ 闭环（OPS-227）；④ 报告。
- 边界：① 分层审计；② 闭环（OPS-227）；③ 报告。

**答**：
```javascript
async function tenantSlaAudit() {
  const results = await Promise.all([
    ...baseChecks(),                                   // 五项
    tenantFairnessCheck(),                             // 
    crossServiceSlaCheck(depsGraph),                   // 
    slaDegradeAlignment(),                             // SCN-1010
  ]);
  const failures = results.filter(r => !r.ok);
  audit({ tenantSlaAudit: true, failures });           // 审计（OPS-289）
  // 同 NODE-1014：improvementLoop 是 async（NODE-1002），要 await；
  // 且它返回 { improvements, trend }，字段名对不上。
  const { improvements } = await improvementLoop(failures);
  return { failures, improvements };   // 闭环（OPS-227）
}
```

**评分点**:
- 基础 + 租户 + 跨服务 + 降级对齐全链审计。
- 闭环复用（OPS-227）。

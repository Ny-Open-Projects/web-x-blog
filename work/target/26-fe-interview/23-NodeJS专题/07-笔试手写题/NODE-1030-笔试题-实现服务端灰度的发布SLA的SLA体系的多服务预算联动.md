---
title: [NODE-1030] 笔试题——实现多服务预算联动（跨服务错误预算）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1030：手写预算联动

**需求与边界**：
- 需求：预算联动——① 跨服务预算传播（下游预算 × 上游预算——数学）；② 联动冻结（下游预算烧穿 → 上游冻结）；③ 联动的审计（OPS-273）；④ 联动的巡检。
- 边界：① 传播的数学；② 冻结的联动；③ 巡检。

**答**：
```javascript
async function crossServiceBudget(depsGraph) {
  for (const [svc, deps] of Object.entries(depsGraph)) {
    const exhausted = deps.filter(d => errorBudget(d).remaining <= 0);   // 任一上游预算烧穿（不能拿 remaining 相乘：两个负数相乘是正数）
    if (exhausted.length) {
      await freezeFeatureReleases(svc);                // 联动冻结
      alert({ type: 'CROSS_SERVICE_BUDGET', svc, deps: exhausted });
      audit({ svc, budget: 'exhausted' });             // 审计（OPS-273）
    }
  }
}
```

**评分点**:
- 跨服务预算传播（数学）。
- 联动冻结。
- 巡检 + 审计（OPS-273）。

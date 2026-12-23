---
title: [NODE-1002] 笔试题——实现 SLA 体系改进闭环（审计→改进→验证→度量）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1002：手写改进闭环

**需求与边界**：
- 需求：SLA 改进闭环——① 审计发现；② 改进项（OPS-227）；③ 改进的验证（复测）；④ 改进的度量（SLA 达标率趋势）。
- 边界：① 改进的 owner（OPS-227）；② 改进的期限（OPS-227）；③ 改进的验证。

**答**：
```javascript
async function slaImprovementLoop(failures) {          // 入参是审计失败项列表（NODE-1014 / 1026 / 1029 都这样传）
  const improvements = failures.map(f => ({
    item: f.fix, owner: f.owner ?? 'sla-team', due: inDays(30),
    verify: f.verifyMetric ?? 'sla-audit-pass',
  }));                                                 // 改进项（OPS-227）
  await track(improvements);                           // 跟踪
  for (const imp of improvements)
    if (Date.now() > imp.due && !await verify(imp))    // 过了期限才叫逾期
      escalate(imp);                                   // 逾期升级（OPS-227）
  const trend = await slaTrendForecast();              // 度量
  return { improvements, trend };
}
```

**评分点**:
- 审计→改进→验证→度量四步闭环。
- 逾期升级（OPS-227）。

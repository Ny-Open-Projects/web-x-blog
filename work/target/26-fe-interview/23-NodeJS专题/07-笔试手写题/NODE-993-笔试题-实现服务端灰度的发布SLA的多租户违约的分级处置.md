---
title: [NODE-993] 笔试题——实现租户违约分级处置（金租户优先处理）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-993：手写违约分级

**需求与边界**：
- 需求：租户违约分级——① 租户等级 × 违约级别的处置矩阵（金 P0 优先）；② 处置的时效（金租户即时——OPS-210）；③ 处置的审计（OPS-220）；④ 处置的闭环（OPS-227）。
- 边界：① 分级的时效（OPS-210）；② 处置的资源（NODE-678）；③ 处置的闭环（OPS-227）。

**答**：
```javascript
// 处置的时效（OPS-210）：金租户即时，其余按违约级别
const ESCALATION_BY_TIER = {
  gold: { P0: 'immediate', P1: 'immediate', P2: 'immediate' },
  silver: { P0: 'immediate', P1: '4h', P2: 'next-day' },
  bronze: { P0: 'immediate', P1: 'next-day', P2: 'next-day' },
};
const TIERS = ['gold', 'silver', 'bronze'];
const LEVELS = ['P0', 'P1', 'P2'];
// 租户等级 × 违约级别的处置矩阵：9 个组合全覆盖，金租户走专属团队
const HANDLING_MATRIX = Object.fromEntries(
  Object.entries(ESCALATION_BY_TIER).flatMap(([tier, byLevel]) =>
    Object.entries(byLevel).map(([level, escalate]) => [
      `${tier}-${level}`, { escalate, team: tier === 'gold' ? 'gold-team' : 'shared' },
    ])));
// 构建期校验矩阵完整性：少配一格会让该组合在运行时才炸，
// 这里直接指出来缺哪一格（需求①要求矩阵全覆盖）
for (const tier of TIERS)
  for (const level of LEVELS)
    if (!HANDLING_MATRIX[`${tier}-${level}`])
      throw new Error(`HANDLING_MATRIX_INCOMPLETE:${tier}-${level}`);
async function handleTenantBreach(breach) {
  const handling = HANDLING_MATRIX[`${breach.tier}-${breach.level}`];
  if (!handling) throw new Error(`NO_HANDLING:${breach.tier}-${breach.level}`);   // 矩阵没覆盖到的组合：显式报错，别悄悄按错的处理
  await escalate(handling.team, { breach, within: handling.escalate });   // 时效（OPS-210）
  await track(breach);                                 // 闭环（OPS-227）
  await audit({ breach: breach.id, handling });        // 审计（OPS-220）
  return handling;
}
```

**评分点**:
- 租户等级×违约矩阵。
- 分级时效（OPS-210）。
- 闭环 + 审计（OPS-227/OPS-220）。

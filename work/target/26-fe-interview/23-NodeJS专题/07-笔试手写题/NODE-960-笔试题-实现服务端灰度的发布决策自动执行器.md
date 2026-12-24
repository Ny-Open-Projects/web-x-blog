---
title: [NODE-960] 笔试题——实现发布决策自动执行器（决策→动作→验证）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-960：手写决策执行

**需求与边界**：
- 需求：决策自动执行（OPS-242）——① 决策→动作映射（放行/熔断/回滚——OPS-242）；② 执行的权限（OPS-253）；③ 执行的验证（SCN-865）；④ 执行的审计（OPS-273）。
- 边界：① 自动执行的边界（≤25% 自动——OPS-242）；② 执行的幂等（NODE-655）；③ 执行失败的处理（OPS-227）。

**答**：
```javascript
const AUTO_RAMP_LIMIT = 25;                             // 自动执行的边界（OPS-242）：自动放量不超过 25%，再往上要人来点
const ACTIONS = {                                      // 决策→动作映射（OPS-242）：按名字延迟取，模块顶层不直接引用处理函数
  ramp: (ctx) => setGray(ctx), break: (ctx) => circuitBreak(ctx), rollback: (ctx) => multidimRollback(ctx),
};
async function executeDecision(decision) {
  requireRole(decision.by, decision.requires ?? 'release-owner');   // 权限（OPS-253）
  if (decision.by === 'auto' && decision.action === 'ramp' && decision.context.to > AUTO_RAMP_LIMIT)
    throw new Error('AUTO_LIMIT_EXCEEDED');            // 自动决策越界：拒绝执行
  const action = ACTIONS[decision.action];
  if (!action) throw new Error(`UNKNOWN_ACTION:${decision.action}`);
  let outcome;
  try {
    outcome = await withIdempotency(`dec:${decision.id}`, async () => {   // 幂等（NODE-655）
      const r = await action(decision.context);
      const verified = await verify(decision.verify ?? 'metric-stable');   // 验证（SCN-865）
      return { r, verified };
    });
  } catch (e) {
    await audit({ decision, ok: false, error: String(e) });   // 执行失败也留审计（OPS-273）
    throw e;
  }
  let compensated = null;
  if (!outcome.verified) {
    // 执行后指标没稳住（OPS-227 善后）：
    // 放量类动作要收回已放出的量；熔断/回滚类动作「收紧」本身就是安全方向，
    // 再补偿反而会做反方向的事，只需告警转人工。
    if (decision.action === 'ramp') {
      // 补偿单独幂等：与动作本身共用幂等键会让「动作已执行、验证未过」的重试跳过补偿
      compensated = await withIdempotency(`comp:${decision.id}`, async () =>
        ACTIONS.rollback({ ...decision.context, reason: 'unverified' }));
    }
    await alert({ type: 'DECISION_UNVERIFIED', decision, compensated });
  }
  await audit({ decision, ok: true, result: outcome, compensated });   // 审计（OPS-273）
  return { ...outcome, compensated };
}
```

**评分点**:
- 决策→动作映射（OPS-242）。
- 权限 + 幂等（OPS-253）。
- 执行验证（SCN-865）。
- 审计（OPS-273）。

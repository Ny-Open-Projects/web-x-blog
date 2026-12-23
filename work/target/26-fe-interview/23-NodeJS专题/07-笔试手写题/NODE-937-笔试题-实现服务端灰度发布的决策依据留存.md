---
title: [NODE-937] 笔试题——实现灰度决策依据留存（决策→快照→审计）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-937：手写决策留存

**需求与边界**：
- 需求：决策依据留存（OPS-273/OPS-244）——① 决策快照（决策时的看板/指标——OPS-273 计划冻结语义）；② 决策人/依据/时间（OPS-273）；③ 快照的检索（复盘——OPS-248）；④ 依据的完整性校验（OPS-309 要素）。
- 边界：① 快照的不可变（append-only——NODE-775）；② 决策的权限（OPS-253）；③ 快照的消费（演练/审计——OPS-220）。

**答**：
```javascript
// 完整性校验（OPS-309）：一条决策必须带齐的要素
const REQUIRED_DECISION_FIELDS = ['action', 'by', 'requires', 'reason'];
async function recordDecision(release, decision) {
  const missing = REQUIRED_DECISION_FIELDS.filter(f => decision[f] == null || decision[f] === '');
  if (missing.length) throw new Error(`决策要素不全：${missing.join('、')}`);
  requireRole(decision.by, decision.requires);         // 决策的权限（OPS-253）
  const snapshot = {
    board: await grayBoard(release),                   // 决策时的看板
    metrics: await versionMetrics(release),            // 决策时的指标：计划冻结语义（OPS-273）
    decision, by: decision.by, ts: Date.now(),         // 决策人 / 依据 / 时间（OPS-273）
  };
  await appendDecision(snapshot);                      // 快照不可变：append-only（NODE-775）
  audit({ decision: decision.action, by: decision.by });   // 审计（OPS-273）
  return { recorded: true };
}
// 快照的检索（OPS-248）：复盘 / 演练 / 审计（OPS-220）都从这里取
async function getDecisions(releaseId) { return readDecisions(releaseId); }
```

**评分点**:
- 决策快照（看板+指标——OPS-273 计划冻结）。
- append-only + 权限（NODE-775/OPS-253）。
- 检索消费（OPS-248）。
- 完整性校验（OPS-309）。

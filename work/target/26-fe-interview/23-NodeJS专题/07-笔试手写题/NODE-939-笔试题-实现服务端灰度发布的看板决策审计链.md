---
title: [NODE-939] 笔试题——实现灰度决策审计链（决策序列完整性）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-939：手写审计链

**需求与边界**：
- 需求：决策审计链（OPS-273）——① 决策序列链（每次决策快照——NODE-937）；② 链完整性（决策序列无缺失——合法迁移序列，OPS-292）；③ 链验证（哈希链——NODE-775）；④ 链的消费（复盘/审计——OPS-248）。
- 边界：① 合法迁移序列（放量状态机——OPS-292）；② 链的 append-only（NODE-775）；③ 链的定期验证（NODE-775）。

**答**：
```javascript
// 合法迁移序列（OPS-292 放量状态机）：从哪个动作可以走到哪个动作
const LEGAL_TRANSITIONS = {
  INIT: ['start-gray'], 'start-gray': ['ramp', 'pause', 'rollback'], pause: ['ramp', 'rollback'],
  ramp: ['ramp', 'pause', 'rollback', 'complete'], rollback: ['start-gray'], complete: [],
};
const legalTransition = (prev, d) => (LEGAL_TRANSITIONS[prev?.action ?? 'INIT'] ?? []).includes(d.action);
async function decisionChainVerify(releaseId) {
  const chain = await decisionChain(releaseId);        // 决策序列（NODE-937）
  const gaps = chain.map((d, i) => (legalTransition(chain[i - 1], d) ? null
    : { at: i, from: chain[i - 1]?.action ?? 'INIT', to: d.action })).filter(Boolean);   // 缺失定位（审计可行动）
  const legal = chain.length > 0 && gaps.length === 0; // 一条决策都没有的链不算完整
  const hashOk = await verifyChainHash(chain);         // 链验证：哈希链（NODE-775）
  return { legal, hashOk,
    pass: legal && hashOk,
    gaps,
    archive: await releaseArchive(releaseId) };        // 链的消费（OPS-248）
}
```

**评分点**:
- 合法迁移序列校验（OPS-292 状态机）。
- 哈希链验证（NODE-775）。
- 缺失定位（审计可行动）。
- 消费（OPS-248）。

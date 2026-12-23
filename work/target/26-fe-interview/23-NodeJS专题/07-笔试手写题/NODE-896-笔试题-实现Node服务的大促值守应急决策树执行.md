---
title: [NODE-896] 笔试题——实现大促值守应急决策树执行（预案一键执行）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-896：手写应急决策树

**需求与边界**：
- 需求：应急决策树（SCN-865/OPS-234）——① 故障分类 → 预案映射（SCN-865 矩阵）；② 预案一键执行（值班权限——OPS-253）；③ 执行验证（预案生效验证——SCN-865）；④ 决策记录（OPS-273）。
- 边界：① 决策树的分叉条件（故障级别/影响面——OPS-234）；② 预案执行的审计（谁在何时执行了什么——OPS-220）；③ 决策树的演练保鲜（SCN-833）。

**答**：
```javascript
// 决策树的节点结构一致：actions 是动作名数组（对应 actions 表里的实现），verify 是验证项
const DECISION_TREE = {
  'machine-down': { actions: ['all-to-human', 'throttle-upload'], verify: 'human-routing' },
  'db-slow': { actions: ['isolate-slow-pool', 'expand-slow-pool'], verify: 'pool-health' },   // NODE-862
  'api-error-50': { actions: ['degrade-L2', 'pause-ramp'], verify: 'error-rate' },   // NODE-778
};
async function emergency(decision, oncall) {
  requireRole(oncall, 'oncall-mgr');                   // 权限（OPS-253）
  const plan = DECISION_TREE[decision.type];
  if (!plan) throw new Error(`没有这个预案：${decision.type}`);
  let verified = null;
  try {
    for (const action of plan.actions) await actions[action](decision.context);
    verified = await verify(plan.verify);              // 生效验证（SCN-865）
    return { verified };
  } finally { audit({ decision, by: oncall, verified }); }   // 决策记录（OPS-273）：执行中途失败也要留痕
}
```

**评分点**:
- 故障→预案映射（SCN-865 矩阵）。
- 一键执行 + 权限（OPS-253）。
- 执行验证（SCN-865）。
- 决策记录（OPS-273）。

---
title: [NODE-949] 笔试题——实现决策链与预案联动（决策触发预案执行）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-949：手写预案联动

**需求与边界**：
- 需求：决策与预案联动——① 决策触发预案（决策树→预案卡片）；② 预案执行（卡片）；③ 执行验证（预案验证）；④ 联动审计（OPS-273）。
- 边界：① 预案的权限（OPS-253）；② 联动的去抖（OPS-276）；③ 联动的演练（OPS-269）。

**答**：
```javascript
decisionTree.on('decision', async ({ type, context, by }) => {   // 决策树
  if (recentlyExecuted(type)) return;                  // 去抖（OPS-276）
  await requireRole(by, 'oncall-mgr');                   // 权限（OPS-253）
  const card = playbookCard(type);                       // 预案卡片
  for (const action of card.action) await execute(action, context);
  const verified = await verify(card.verify);          // 验证（预案验证）
  audit({ decision: type, verified });                 // 审计（OPS-273）
});
```

**评分点**:
- 决策树→预案卡片联动（OPS-932）。
- 权限 + 去抖（OPS-253/276）。
- 执行验证（预案验证）。
- 审计（OPS-273）。

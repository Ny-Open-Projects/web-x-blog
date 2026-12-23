---
title: [NODE-929] 笔试题——实现多服务发布协同看板（发布计划进度）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-929：手写协同看板

**需求与边界**：
- 需求：多服务看板（OPS-207）——① 发布计划进度（各服务阶段——OPS-207 看板）；② 卡点标注（步骤超时——OPS-207）；③ 联动状态（依赖服务的灰度健康——NODE-924）；④ 决策入口（OPS-253）。
- 边界：① 看板的实时性（事件流——OPS-207）；② 卡点检测（OPS-207）；③ 决策的权限（OPS-253）。

**答**：
```javascript
async function multiServiceBoard(plan) {
  // 进度 + 卡点标注（OPS-207）+ 联动健康（NODE-924）：各服务的健康检查是异步的，并行取
  const progress = await Promise.all(plan.services.map(async s => ({
    app: s.app, stage: s.stage, stuck: isStuck(s, 10 * 60_000),
    health: await canaryHealth(s),
  })));
  const stuck = progress.filter(p => p.stuck);
  for (const p of stuck) await notifyOwner(p);         // 卡点通知（OPS-207）：每个卡住的服务都要通知，不止第一个
  return {
    progress, stuck: stuck.map(p => p.app),
    buttons: allowedOps(plan).map(op => ({ action: op, require: op === 'rollback' ? 'oncall-mgr' : null })),   // 决策入口的权限（OPS-253）
    audit: await executionLog(plan),                   // 审计（OPS-273）
  };
}
```

**评分点**:
- 进度 + 卡点标注（OPS-207）。
- 联动健康（NODE-924）。
- 决策入口权限（OPS-253）。
- 审计（OPS-273）。

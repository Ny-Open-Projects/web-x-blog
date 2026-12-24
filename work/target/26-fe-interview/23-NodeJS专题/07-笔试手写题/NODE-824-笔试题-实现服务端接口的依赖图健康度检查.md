---
title: [NODE-824] 笔试题——实现服务依赖图健康度检查（级联故障预警）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-824：手写依赖健康

**需求与边界**：
- 需求：服务依赖图健康（NODE-669/NODE-703）——① 依赖图建模（服务 → 依赖服务——拓扑）；② 级联预警（下游熔断 → 上游熔断概率预警——图传播）；③ 依赖冗余度评估（单点依赖检测——bus factor，ENG-314）；④ 健康度输出（全图状态 + 风险点）。
- 边界：① 图数据来源（部署声明 + 调用统计——OPS-261 影响面）；② 预警的阈值（下游熔断 → 上游请求失败率上升——传导检测）；③ 图变更检测（依赖变化即审计——OPS-260）。

**答**：
```javascript
function dependencyHealth(depsGraph, liveStatus) {
  // 1. 级联预警：下游 open → 依赖它的上游失败率上升预测——沿图往上传（A→B→C，C 熔断，B 和 A 都受影响）
  const brokenOf = Object.fromEntries(Object.keys(depsGraph).map(s => [s, new Set()]));
  for (let grew = true; grew;) {                        // 传到不动点为止（有环也不会死循环：集合只增不减）
    grew = false;
    for (const [svc, deps] of Object.entries(depsGraph)) {
      for (const d of deps) {
        if (liveStatus[d]?.breaker === 'open' && !brokenOf[svc].has(d)) { brokenOf[svc].add(d); grew = true; }
        for (const b of brokenOf[d] ?? []) if (!brokenOf[svc].has(b)) { brokenOf[svc].add(b); grew = true; }
      }
    }
  }
  const cascade = Object.entries(brokenOf)
    .filter(([, broken]) => broken.size)
    .map(([svc, broken]) => ({
      svc, broken: [...broken],                        // 根因：直接或间接熔断的下游
      predictedImpact: [...broken].reduce((sum, b) => sum + (liveStatus[b]?.latencyDelta ?? 0), 0),   // 预计多出来的延迟（毫秒）
    }));
  // 2. 单点依赖（bus factor——ENG-314 同构）
  const singlePoints = Object.entries(depsGraph)
    .filter(([svc, deps]) => deps.length === 1)
    .map(([svc, [d]]) => ({ svc, single: d, risk: liveStatus[d]?.criticality ?? 'low' }));
  const total = Object.keys(depsGraph).length;
  return {
    cascade,                                           // 级联预警（NODE-669 传播）
    singlePoints,                                      // 单点依赖清单
    health: total ? 1 - cascade.length / total : 1,    // 全图健康分：没被熔断波及的服务占比
    drillSuggest: singlePoints.map(s => `演练 ${s.svc} 依赖 ${s.single} 故障（OPS-281 注入）`),
  };
}
// 边界③：图变更检测（依赖变化即审计——OPS-260）
function diffDepsGraph(prev, next) {
  const changes = [];
  const svcs = new Set([...Object.keys(prev ?? {}), ...Object.keys(next ?? {})]);
  for (const svc of svcs) {
    const before = new Set(prev?.[svc] ?? []), after = new Set(next?.[svc] ?? []);
    for (const d of after) if (!before.has(d)) changes.push({ svc, dep: d, type: 'added' });
    for (const d of before) if (!after.has(d)) changes.push({ svc, dep: d, type: 'removed' });
  }
  if (changes.length) audit({ action: 'deps-graph-changed', changes, at: Date.now() });
  return changes;
}
```

**评分点**:
- 级联预警（下游熔断 → 上游影响预测——图传播）。
- 单点依赖检测（bus factor——ENG-314 同构）。
- 演练建议联动（注入器——OPS-281）。
- 全图健康分（可视化）。

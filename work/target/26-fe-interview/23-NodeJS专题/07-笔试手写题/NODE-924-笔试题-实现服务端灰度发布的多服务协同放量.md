---
title: [NODE-924] 笔试题——实现多服务协同放量（依赖服务的灰度联动）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-924：手写协同放量

**需求与边界**：
- 需求：多服务协同（OPS-254）——① 依赖服务的灰度联动（上游灰度依赖下游 canary——NODE-844 DAG）；② 协同放量节奏（依赖先行——OPS-251 拓扑）；③ 联动摘流（依赖摘流 → 上游回 stable——NODE-820）；④ 联动审计（OPS-273）。
- 边界：① 协同的 DAG（发布计划拓扑——OPS-291）；② 联动的判定（依赖灰度健康——NODE-798）；③ 协同的演练（OPS-281）。

**答**：
```javascript
// svc 依赖的服务里有没有 deps 里的（NODE-844）
const dependsOnAny = (svc, deps) => (svc.dependsOn ?? []).some(d => deps.some(f => (f.app ?? f) === d));
async function coordinatedRamp(plan) {                 // 发布计划拓扑（OPS-251）
  const ramped = []; let aborted = null;
  for (const batch of topoBatches(plan.services)) {    // BLD-324：依赖先行
    const results = await Promise.allSettled(batch.map(svc => grayRamp(svc)));   // 并行放量
    ramped.push(...batch.filter((_, i) => results[i].status === 'fulfilled'));
    const health = await Promise.all(batch.map(svc => canarySentinel(svc).evaluate()));   // 联动判定（NODE-798）
    const failed = batch.filter((_, i) => results[i].status === 'rejected' || health[i].fails);
    if (failed.length) {
      // 联动摘流（NODE-820）：出问题的服务，加上已经放过量、且依赖它们的上游，一起回 stable
      const hit = [...new Set([...failed, ...ramped.filter(s => dependsOnAny(s, failed))])];
      for (const svc of hit) await unroute(svc);
      aborted = { failed: failed.map(s => s.app), unrouted: hit.map(s => s.app) };
    }
    audit({ batch: batch.map(s => s.app), health, aborted });   // 联动审计（OPS-273）：中止也记
    if (aborted) break;
  }
  return { ramped: ramped.map(s => s.app), aborted };
}
```

**评分点**:
- 拓扑批次协同（OPS-251/BLD-324）。
- 联动摘流（依赖失败 → 上游回 stable——NODE-820）。
- 哨兵联动判定（NODE-798）。
- 审计（OPS-273）。

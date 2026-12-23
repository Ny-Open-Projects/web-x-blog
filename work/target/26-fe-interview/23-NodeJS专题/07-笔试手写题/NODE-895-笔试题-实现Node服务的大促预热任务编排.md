---
title: [NODE-895] 笔试题——实现大促预热任务编排（T-1h 预热清单）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-895：手写预热编排

**需求与边界**：
- 需求：大促预热（SCN-859/SCN-699）——① 预热清单（连接池预热/缓存预热/CDN 预热/JIT 预热——SCN-859）；② 时间编排（T-24h/T-1h/T-5min——SCN-856 预热推送）；③ 预热验证（各层命中率——OPS-246）；④ 预热失败告警（SCN-861）。
- 边界：① JIT 预热（Node 函数预执行——NODE-673 线程池联动）；② 预热任务的幂等（NODE-655）；③ 预热与压测的区分（NODE-717 标记）。

**答**：
```javascript
const WARMUP_PLAN = [
  { at: 'T-24h', tasks: ['cdn-prefetch-assets', 'config-push'], verify: 'cdn' },   // SCN-859
  { at: 'T-1h', tasks: ['db-conn-warmup', 'redis-cache-warmup', 'jit-warmup'], verify: 'cache' },   // NODE-673
  { at: 'T-5min', tasks: ['ws-preconnect', 'final-health-check'], verify: 'ready' },   // SCN-882
];
// done：已经完成的阶段（幂等，NODE-655）——同一次大促里反复调用，只补没跑的阶段
async function runWarmup(now, { done = new Set(), verifyLayer } = {}) {
  const results = [];
  for (const phase of WARMUP_PLAN.filter(p => due(p.at, now))) {
    if (done.has(phase.at)) continue;                  // 跑过的阶段不重复预热
    let allOk = true;
    for (const task of phase.tasks) {
      // 预热与压测的区分：所有预热调用都带 warmup 标记（NODE-717）
      const r = await warmupTasks[task]?.({ mark: 'warmup' }) ?? { ok: false };
      if (!r.ok) { allOk = false; alert({ type: 'WARMUP_FAIL', task, phase: phase.at }); }   // 失败告警（SCN-861）
      results.push({ phase: phase.at, task, ok: r.ok });
    }
    if (verifyLayer) {                                // 预热验证：各层命中率（OPS-246）
      const v = await verifyLayer(phase.verify);
      if (v && !v.ok) { allOk = false; alert({ type: 'WARMUP_VERIFY_FAIL', phase: phase.at, detail: v }); }
    }
    if (allOk) done.add(phase.at);                    // 任务和验证都过才算完成；没过的下次补
  }
  return results;
}
```

**评分点**:
- 三阶段时间编排（T-24h/T-1h/T-5min——SCN-859）。
- 各层预热（连接池/缓存/CDN/JIT——NODE-673/联想-859）。
- 预热验证 + 失败告警（OPS-246/联想-861）。
- 幂等 + 压测标记区分（NODE-655/NODE-717）。

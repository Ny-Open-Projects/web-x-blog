---
title: [NODE-903] 笔试题——实现熔断参数自动调优（误触发率反馈）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-903：手写熔断调优

**需求与边界**：
- 需求：熔断参数自动调优（OPS-276）——① 误触发统计（熔断后下游实际健康——误判，OPS-276）；② 参数调整（阈值过松/过紧——误触发率反馈，OPS-276）；③ 调优的灰度（参数变更灰度验证——OPS-228）；④ 调优审计（OPS-219）。
- 边界：① 误判的判定（熔断后探测下游健康——NODE-669 half-open 数据）；② 调优的范围（阈值 ±20%——防极端）；③ 调优的观察期（OPS-276 试用期语义）。

**答**：
```javascript
const LIMIT = 0.2, TRIAL_MS = 24 * 3600_000;           // 调优范围：每次最多 ±20%（防极端）；观察期 24h
async function tuneBreaker(api, { current, stats30d, trialMs = TRIAL_MS, now = Date.now } = {}) {
  const cur = current ?? breaker(api).threshold;       // 这个接口当前的阈值（不是全局配置）
  const stats = stats30d ?? breaker(api).stats30d();
  if (!stats.trips.length) return { action: 'NONE', reason: 'no-trips' };   // 没有熔断样本：不调
  const falseTrips = stats.trips.filter(t => probeHealthy(t.after));   // 熔断后实际健康 = 误判（OPS-276）
  const fpRate = falseTrips.length / stats.trips.length;
  const bound = v => Math.min(cur * (1 + LIMIT), Math.max(cur * (1 - LIMIT), v));   // 夹在 ±20% 内
  let next;
  if (fpRate > 0.3) next = bound(cur * 1.2);          // 误判率高：阈值放宽
  else if (fpRate < 0.05 && stats.missedTrips > 0) next = bound(cur * 0.9);   // 误判率低但有漏：收紧
  else return { action: 'NONE', fpRate };
  // 观察期语义（OPS-276）：新参数先进试用期，试用期内效果没变好就回到旧值
  await grayApply(api, { threshold: next }, { trialMs, rollbackTo: cur });   // 灰度验证（OPS-228）
  audit({ api, from: cur, to: next, fpRate, trialUntil: now() + trialMs });   // 审计（OPS-219）：两个方向都记
  return { action: next > cur ? 'LOOSEN' : 'TIGHTEN', from: cur, to: next, fpRate };
}
// 试用期结束后的复核：误判率或漏判数没有变好就回滚
async function reviewTrial(api, before, after, rollbackTo) {
  const ok = after.fpRate <= before.fpRate && (after.missedTrips ?? 0) <= (before.missedTrips ?? 0);
  if (!ok) await grayApply(api, { threshold: rollbackTo });
  audit({ api, action: ok ? 'TRIAL_CONFIRM' : 'TRIAL_ROLLBACK', after });
  return ok;
}
```

**评分点**:
- 误触发统计（熔断后探测健康——OPS-276）。
- 双向调优（误判放宽/漏判收紧）± 范围约束。
- 灰度验证（OPS-228）+ 审计（OPS-219）。
- 观察期语义（OPS-276）。

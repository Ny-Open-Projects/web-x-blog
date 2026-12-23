---
title: [NODE-820] 笔试题——实现网关灰度实例健康联动（canary 摘流回退）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-820：手写灰度摘流

**需求与边界**：
- 需求：canary 摘流（NODE-776/NODE-706）——① canary 实例错误率监控（per 实例——NODE-706 副本粒度）；② 摘流（错误率超阈 → canary 实例摘流，流量回 stable——OPS-237 降档语义）；③ 恢复探测（半开——NODE-669）；④ 摘流决策审计（OPS-273）。
- 边界：① 全 canary 摘光的处理（全部回 stable——灰度自动终止信号，OPS-237）；② 摘流与哨兵联动（哨兵判定 → 摘流执行——NODE-798）；③ 恢复的验证（canary 修复后重新灰度——新灰度周期，OPS-268）。

**答**：
```javascript
function startCanaryDrain({ threshold = 0.5, intervalMs = 10_000, probeAfterMs = 60_000 } = {}) {
  const timer = setInterval(async () => {
    for (const i of canaryInstances) {
      const errRate = windowErrorRate(i.stats);          // per 实例（NODE-706）
      if (errRate > threshold && i.serving) {
        i.serving = false;                               // 摘流
        i.drainedAt = Date.now();
        traffic.route(i, { to: 'stable' });              // 流量回 stable（OPS-237 降档）
        await audit({ action: 'CANARY_UNROUTE', instance: i.id, errRate });   // 审计（OPS-273）
        if (canaryInstances.every(c => !c.serving))
          alert({ type: 'GRAY_TERMINATED', note: 'canary 全部摘流——灰度自动终止，回滚决策树（OPS-234）' });
        scheduleHalfOpenProbe(i);                        // 半开探测（NODE-669）
      }
      // 恢复要过半开探测，且摘流后至少观察 probeAfterMs（别在同一拍里摘了又放）
      if (!i.serving && i.drainedAt !== undefined && Date.now() - i.drainedAt >= probeAfterMs && probeOk(i)) {
        i.serving = true;
        traffic.route(i, { to: 'canary' });              // 重新灰度（新灰度周期——OPS-268）
        await audit({ action: 'CANARY_RECOVER', instance: i.id });
      }
    }
  }, intervalMs);
  return () => clearInterval(timer);
}
```

**评分点**:
- per 实例摘流（副本粒度——NODE-706）。
- 流量回 stable（降档语义——OPS-237）。
- 全摘自动终止信号（灰度终止 → 决策树——OPS-234）。
- 半开探测恢复（NODE-669）。

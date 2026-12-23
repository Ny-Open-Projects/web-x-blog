---
title: [NODE-863] 笔试题——实现灰度实例故障自动隔离（per 实例摘流）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-863：手写实例隔离

**需求与边界**：
- 需求：实例级故障隔离（NODE-776/NODE-706）——① per 实例错误率统计（实例维度——NODE-706）；② 自动摘流（错误率超阈——实例摘流，NODE-776）；③ 摘流后的恢复探测（NODE-669）；④ 摘流数量告警（多实例摘流 = 系统性问题——非实例问题）。
- 边界：① 摘流的粒度控制（单实例摘——不整服务摘；NODE-706 副本粒度语义）；② 摘流实例的诊断（heapdump——NODE-797）；③ 摘流比例上限（>50% 摘流 = 版本问题回滚——OPS-234）。

**答**：
```javascript
async function isolateOnce(instances, lb, { threshold = 0.5, minSamples = 20, maxUnroutedPct = 0.5 } = {}) {
  if (!instances.length) return { unrouted: [], unroutedPct: 0 };
  const unrouted = [];
  for (const i of instances) {                           // 只摘单实例（NODE-706 副本粒度）
    if (!i.serving) continue;
    const rate = windowErrRate(i), samples = windowSamples(i);
    if (samples < minSamples || rate <= threshold) continue;   // 样本太少不判：一个错误就把实例摘了是误伤
    const down = instances.filter((x) => !x.serving).length;
    if ((down + 1) / instances.length > maxUnroutedPct) continue;   // 摘流比例上限：再多摘就是把容量摘没了，交给下面的版本问题告警
    i.serving = false; unrouted.push(i);
    lb.unroute(i);                                      // 摘流（NODE-776）
    triggerDiag(i);                                     // 摘流实例诊断（NODE-797）
    scheduleHalfOpen(i, recoverIfHealthy);              // 半开探测（NODE-669）
    await audit({ action: 'INSTANCE_UNROUTE', id: i.id, errRate: rate });
  }
  const unroutedPct = instances.filter((i) => !i.serving).length / instances.length;   // 按实际已摘的比例算
  if (unroutedPct > maxUnroutedPct) await alert({ type: 'MAJORITY_UNHEALTHY', unroutedPct, action: '触发回滚决策树' });   // >50% = 版本问题（OPS-234）
  return { unrouted: unrouted.map((i) => i.id), unroutedPct };
}
// 恢复探测：错误率回落就放回负载均衡
async function recoverIfHealthy(i) {
  if (windowSamples(i) < 10 || windowErrRate(i) > 0.1) return false;
  i.serving = true; lb.route(i);
  await audit({ action: 'INSTANCE_ROUTE', id: i.id });
  return true;
}
function startInstanceIsolator(instances, lb, { intervalMs = 10_000 } = {}) {
  const timer = setInterval(() => isolateOnce(instances, lb).catch((e) => logger.error(e)), intervalMs);
  return () => clearInterval(timer);
}
```

**评分点**:
- per 实例摘流（NODE-706 副本粒度）。
- 摘流实例诊断（NODE-797 一键收集）。
- 摘流比例上限 → 回滚决策（OPS-234）。
- 半开探测恢复（NODE-669）。

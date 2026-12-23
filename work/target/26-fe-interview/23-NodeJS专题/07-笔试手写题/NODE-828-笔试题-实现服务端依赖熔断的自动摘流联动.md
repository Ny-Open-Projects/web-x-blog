---
title: [NODE-828] 笔试题——实现熔断自动摘流联动（下游挂 → 流量转移）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-828：手写熔断摘流

**需求与边界**：
- 需求：熔断摘流联动（NODE-669/NODE-690）——① 下游熔断 → 该下游流量自动转移（备用下游/降级值——NODE-669）；② 摘流恢复（下游恢复自动回流——NODE-669 half-open）；③ 摘流决策记录（NODE-690 聚合）；④ 摘流风暴防御（多下游同时摘——分级让路，NODE-585）。
- 边界：① 备用下游的容量校验（主下游流量转给备用——备用扛得住吗，NODE-699 全局校验）；② 摘流的用户体验（降级标记——NODE-690）；③ 联动的自动化边界（自动摘流 OK——自动切回需验证，OPS-259）。

**答**：
```javascript
function installFailover(breaker, { targets, router }, { maxConcurrentShift = 2 } = {}) {
  const shiftedTo = new Map();                          // 已摘流的下游 → 备用
  const shiftedLoad = new Map();                        // 备用下游 → 已经转过去的流量
  const loadOf = (b) => currentLoad(b) + (shiftedLoad.get(b) ?? 0);
  breaker.on('open', async ({ target }) => {             // 熔断触发 → 自动摘流（NODE-669）
    const cfg = targets[target];
    const backup = cfg?.backup;
    if (!backup) return degradePartially(target);       // 没配备用：只能降级
    if (shiftedTo.has(target)) return;                  // 已经摘过：别重复转
    // 摘流风暴防御：多个下游同时熔断时，低优先级的让路（NODE-585 分级让路）
    if (shiftedTo.size >= maxConcurrentShift && cfg.priority !== 'high') return degradePartially(target);
    // 备用容量校验：备用要扛得住主下游的全部流量，算上已经转给它的（NODE-699）
    if (backupCapacity(backup) - loadOf(backup) < currentLoad(target)) return degradePartially(target);
    await router.shift(target, { to: backup });          // 流量转移
    shiftedTo.set(target, backup);
    shiftedLoad.set(backup, (shiftedLoad.get(backup) ?? 0) + currentLoad(target));
    await report({ type: 'FAILOVER', target, to: backup });   // 降级标记（NODE-690）
  });
  breaker.on('halfOpen', async ({ target }) => {         // 恢复探测通过 → 回流（切回要验证——OPS-259）
    const verified = await probeDownstream(target);
    if (!verified) return;                               // 没过：维持摘流
    await router.shift(target, { to: target });
    const backup = shiftedTo.get(target);
    if (backup !== undefined) {
      shiftedTo.delete(target);
      shiftedLoad.set(backup, Math.max(0, shiftedLoad.get(backup) - currentLoad(target)));
    }
    await report({ type: 'FAILOVER_RECOVER', target });
  });
}
```

**评分点**:
- 熔断 → 自动摘流转移（NODE-669 联动）。
- 备用容量校验（转移不雪崩备用——NODE-699 全局）。
- half-open 恢复回流（NODE-669 语义）。
- 降级标记与聚合（NODE-690）。

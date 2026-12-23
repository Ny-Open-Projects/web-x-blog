---
title: [NODE-878] 笔试题——实现依赖降级矩阵自动触发（熔断→降级→摘流）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-878：手写降级联动

**需求与边界**：
- 需求：降级自动触发链（NODE-669/NODE-778/NODE-828）——① 熔断触发（NODE-669 open 事件）；② 降级执行（策略级联——NODE-778）；③ 流量转移（备用下游——NODE-828）；④ 全链事件（触发→执行→恢复——可观测）。
- 边界：① 触发的去抖（同下游 5 分钟内不重复触发——OPS-276）；② 降级链的预算（NODE-778 级联预算）；③ 恢复验证（NODE-669 half-open）。

**答**：
```javascript
function installAutoDegrade(breaker, degradationMatrix, { debounceMs = 5 * 60_000 } = {}) {
  const triggeredAt = new Map();                         // target → 上次触发时间（去抖——OPS-276）
  // 级联预算（NODE-778）：每一级只给 s.budget 这么长时间，超时 / 抛错都算这一级失败
  const within = (p, ms) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('STRATEGY_TIMEOUT')), ms);
    Promise.resolve(p).then((v) => { clearTimeout(timer); resolve(v); }, (e) => { clearTimeout(timer); reject(e); });
  });
  breaker.on('open', async ({ target }) => {             // 熔断触发（NODE-669）
    if (Date.now() - (triggeredAt.get(target) ?? 0) < debounceMs) return;   // 去抖：同下游 5 分钟内不重复触发
    triggeredAt.set(target, Date.now());
    const chain = degradationMatrix[target] ?? { strategies: [] };   // 策略级联（NODE-778）：没配降级的下游也有兜底
    let rerouted = false;
    for (const s of chain.strategies) {
      let out = null;
      try { out = await within(tryStrategy(s, target), s.budget ?? 2000); }
      catch { out = null; }
      if (out) {                                         // 全链事件：触发 → 执行
        await report({ type: 'AUTO_DEGRADE', target, strategy: s.name });
        return;
      }
      if (s.next === 'reroute' && !rerouted) { await failover(target); rerouted = true; }   // 流量转移（NODE-828）：只转一次
    }
    await report({ type: 'AUTO_DEGRADE_EXHAUSTED', target });
    if (!rerouted) await failover(target);               // 级联全失败：最后兜底转备用下游
  });
  breaker.on('closed', async ({ target }) => {           // 恢复（NODE-669 half-open）
    triggeredAt.delete(target);                          // 清掉去抖：再 open 要能重新触发降级
    await report({ type: 'AUTO_RECOVER', target });
    await restoreChain(target);                          // 降级回滚（NODE-778）
  });
}
```

**评分点**:
- 熔断→降级→转移三级联动（NODE-669/NODE-778/NODE-828）。
- 去抖防御（OPS-276）。
- 恢复回滚降级（half-open——NODE-669）。
- 全链事件可观测。

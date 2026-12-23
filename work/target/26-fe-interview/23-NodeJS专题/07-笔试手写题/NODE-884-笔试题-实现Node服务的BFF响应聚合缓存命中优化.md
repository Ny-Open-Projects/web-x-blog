---
title: [NODE-884] 笔试题——实现 BFF 聚合缓存命中优化（部分命中渲染）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-884：手写部分命中

**需求与边界**：
- 需求：聚合部分命中（NODE-823）——① 聚合响应的组件级缓存（NODE-823）；② 部分命中渲染（命中组件直接用缓存、MISS 组件回源——NODE-823）；③ 缓存命中率看板（NODE-718）；④ 命中优化的建议（哪些组件 TTL 调整——NODE-718）。
- 边界：① 缓存与降级交互（缓存命中优先于降级——NODE-778 级联首层）；② 命中率下降告警（NODE-718）；③ 缓存键维度对齐（NODE-805）。

**答**：
```javascript
async function aggregateWithCache(spec, ctx) {
  const out = {}; const misses = []; const keyOf = new Map();
  for (const d of spec) {                              // NODE-740 DAG
    const key = cacheKey(d, ctx);                      // 缓存键全维度（NODE-805）
    keyOf.set(d.key, key);
    const hit = componentCache.get(key);
    if (hit !== undefined) out[d.key] = hit; else misses.push(d);    // 部分命中（NODE-823）：缓存值是 0 / null 也算命中
  }
  const hitRate = spec.length ? 1 - misses.length / spec.length : 1;   // 空请求按全命中算，别出 NaN
  const data = { ...out };
  if (misses.length) {
    const missKeys = new Set(misses.map(d => d.key));
    // 上游命中的依赖直接把缓存结果喂进去，只把「也 MISS 的依赖」留给编排器排顺序
    const sub = misses.map((d) => ({
      ...d,
      dependsOn: (d.dependsOn ?? []).filter((k) => missKeys.has(k)),
      call: (c, o) => d.call(c, { ...o, ...Object.fromEntries((d.dependsOn ?? []).filter((k) => !missKeys.has(k)).map((k) => [k, out[k]])) }),
    }));
    const r = await dagOrchestrate(sub, ctx);          // 只编排 MISS（NODE-813）
    for (const d of misses) {
      if (r.degraded.includes(d.key)) { data[d.key] = r.data[d.key]; continue; }   // 降级产物不进缓存（NODE-729）
      componentCache.set(keyOf.get(d.key), r.data[d.key], { ttl: d.ttl });
      data[d.key] = r.data[d.key];
    }
  }
  if (hitRate < 0.5 && spec.length > 5)                // 命中率下降告警（NODE-718）
    alert({ type: 'CACHE_HIT_LOW', hitRate, suggest: tuneTtls(spec) });
  return { data, hitRate };
}
```

**评分点**:
- 部分命中渲染（命中跳过编排——NODE-823）。
- DAG 编排只跑 MISS（NODE-813）。
- 命中率告警 + TTL 调优建议（NODE-718）。
- 缓存键全维度（NODE-805）。

---
title: [NODE-823] 笔试题——实现组件级数据缓存（分区 TTL）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-823：手写组件级缓存

**需求与边界**：
- 需求：组件级缓存（NODE-718）——① 页面分区缓存（页面内组件各自 TTL——NODE-718 三级）；② 缓存键分区（组件参数 hash——NODE-805 全维度）；③ 独立失效（组件数据更新只失效该组件——粒度）；④ 组装（多组件缓存拼装——混合 HIT/MISS）。
- 边界：① 分区 TTL 声明（热榜 10s/商品 5min/推荐 1min——变更频率准则，BLD-226）；② MISS 时的部分渲染（部分组件缓存命中——只渲染 MISS 组件）；③ 缓存雪崩防御（分区 TTL 抖动——NODE-640）。

**答**：
```javascript
const zoneCache = new Map();                           // 组件级缓存（NODE-718）：key → { zone, data, exp }
const ZONES = { hot: { ttl: 10_000 }, goods: { ttl: 300_000 }, recommend: { ttl: 60_000 } };   // 分区 TTL 声明（变更频率准则——BLD-226）
const jitter = (span) => Math.floor(Math.random() * span);
async function assemblePage(req, res) {
  const now = Date.now();
  const parts = Object.entries(ZONES).map(([zone, cfg]) => {   // 分区独立 TTL
    const key = hash([zone, req.params, req.grayBucket]);   // 全维度（NODE-805）
    return { zone, cfg, key, hit: zoneCache.get(key) };
  });
  const rendered = new Set();
  await Promise.all(parts.filter((p) => !(p.hit && p.hit.exp > now)).map(async (p) => {   // 只渲染 MISS（部分渲染）
    const data = await renderZone(p.zone, { signal: deadline(p.cfg.ttl) });
    zoneCache.set(p.key, { zone: p.zone, data, exp: Date.now() + p.cfg.ttl + jitter(p.cfg.ttl * 0.1) });   // TTL 抖动（NODE-640）
    rendered.add(p.zone);
  }));
  const out = {}; const status = {};                    // 按分区声明顺序输出
  for (const { zone, key } of parts) { out[zone] = zoneCache.get(key).data; status[zone] = rendered.has(zone) ? 'MISS' : 'HIT'; }
  res.setHeader('X-Cache', Object.entries(status).map(([z, s]) => `${z}=${s}`).join(', '));   // HIT/MISS 汇总（NODE-718 可观测）
  return out;
}
// 独立失效：组件数据更新只清该组件（粒度）
function invalidateZone(zone) {
  for (const [key, hit] of zoneCache) if (hit.zone === zone) zoneCache.delete(key);
}
```

**评分点**:
- 分区独立 TTL（变更频率准则——BLD-226）。
- MISS 部分渲染（缓存命中组件跳过——性能）。
- 全维度键（NODE-805）+ TTL 抖动（NODE-640）。
- HIT/MISS 汇总（可观测——NODE-718）。

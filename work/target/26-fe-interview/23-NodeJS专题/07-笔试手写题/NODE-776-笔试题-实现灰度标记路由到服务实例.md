---
title: [NODE-776] 笔试题——实现灰度标记路由到实例（服务发现过滤）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-776：手写灰度路由

**需求与边界**：
- 需求：服务端灰度路由（NODE-668）——① 实例版本元数据（deployment 标注 version——service discovery meta）；② 按标记路由到对应版本实例（stable/canary——OPS-233 分层）；③ canary 实例不足时兜底（stable 接收——可用性优先）；④ 路由结果 header 传递（OPS-216 全链贯穿）。
- 边界：① 分流哈希稳定（ENG-296 分流器复用）；② 灰度比例可调（配置中心热更——NODE-663）；③ 实例摘流联动（canary 实例不健康 → 回 stable——NODE-706）。

**答**：
```javascript
function grayRoute(req, res, instances) {
  const bucket = req.headers['x-gray-bucket'] ?? computeBucket(req.user);   // 网关标记 or 计算（OPS-216）
  const canary = instances.filter(i => i.meta.version === 'canary' && i.healthy);
  const stable = instances.filter(i => i.meta.version === 'stable' && i.healthy);
  const pool = grayRules.hit(bucket) && canary.length ? canary     // 命中灰度：进 canary
    : stable.length ? stable                        // 未命中 / canary 不健康 → stable 兜底（OPS-233）
    : instances.filter(i => i.healthy);             // stable 也不健康：任一健康实例保底
  if (!pool.length) throw new Error('NO_HEALTHY_INSTANCE');
  const target = pool[stableHash(bucket) % pool.length];   // 同一分流桶落同一实例（哈希稳定——ENG-296）
  res.setHeader('X-Served-Version', target.meta.version);   // 路由结果传递（全链）
  return target;
}
// 比例热更（NODE-663）
function watchGrayRules(configCenter, grayRules) {
  configCenter.on('gray', (r) => { grayRules.update(r); });   // 灰度比例热更
}
```

**评分点**:
- 实例版本元数据 + 过滤路由（deployment meta——NODE-668）。
- canary 不足兜底 stable（可用性优先——OPS-233）。
- 路由结果 header 传递（全链标记——OPS-216）。
- 灰度比例热更 + 哈希稳定（NODE-663/ENG-296）。

---
title: [NODE-807] 笔试题——实现 BFF 响应 ETag 与 304 优化（大响应）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-807：手写 ETag 优化

**需求与边界**：
- 需求：ETag 协商缓存（NODE-692）——① ETag 生成（数据版本驱动——NODE-803 数据版本键，不 hash body——大响应 hash 贵）；② If-None-Match 校验 → 304（省传输）；③ 弱 ETag（动态内容微变容忍）；④ Vary 一致（NODE-777 校验联动）。
- 边界：① ETag 计算成本（数据版本 hash 比 body hash 便宜——缓存友好）；② 304 的收益判断（大响应才值得——NODE-692 成本评估）；③ ETag 与压缩共存（gzip 后的 ETag——Vary: Accept-Encoding）。

**答**：
```javascript
function etagMiddleware() {
  return async (req, res, next) => {
    const dataVer = await dataVersion(req.url);        // 数据版本（NODE-803——不 hash body）
    const etag = `W/"${sha256(JSON.stringify([dataVer, req.profile ?? null, req.grayBucket ?? null])).slice(0, 16)}"`;   // 弱 ETag + 维度
    res.setHeader('ETag', etag);
    res.setHeader('Vary', 'Accept-Encoding, X-Gray-Bucket');   // NODE-777 Vary（profile 取自哪个请求头，那个头也要加进来）
    const inm = String(req.headers['if-none-match'] ?? '');
    if (inm.split(/\s*,\s*/).includes(etag)) {         // 客户端可能带多个 ETag：逐个比
      res.status(304).end();                           // 304 省传输
      telemetry.count('etag-304');
      return;
    }
    next();
  };
}
// 大响应才启用（NODE-692 成本评估）：按路由声明的预期体积挂
function mountEtag(router, routes, { threshold = 50_000 } = {}) {
  for (const route of routes)
    if ((route.expectSize ?? 0) > threshold) router.use(route.path, etagMiddleware());
}
```

**评分点**:
- 数据版本驱动 ETag（不 hash body——大响应省计算，NODE-803 联动）。
- 弱 ETag + 维度组合（profile/gray 进 ETag——Vary 一致）。
- 304 短路 + 计数（可观测）。
- 大响应才启用（成本评估——NODE-692）。

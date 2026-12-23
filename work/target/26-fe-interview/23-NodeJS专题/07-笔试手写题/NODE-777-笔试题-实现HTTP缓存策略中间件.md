---
title: [NODE-777] 笔试题——实现 HTTP 缓存策略中间件（分级 + Vary 校验）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-777：手写缓存策略

**需求与边界**：
- 需求：HTTP 缓存中间件（NODE-692）——① 策略分级（public/private/no-store——按接口声明）；② ETag 协商（304——动态内容轻量缓存）；③ Vary 自动校验（响应依赖的请求头强制 Vary——灰度/端 profile 漏 Vary 告警）；④ 授权响应强制 private（越权缓存防线）。
- 边界：① 弱 ETag（动态内容——内容微变不失效）；② Vary 漏配检测（灰度桶参与响应但未 Vary——自动化校验，OPS-216）；③ 304 的成本（ETag 计算开销 vs 传输节省——大响应才值得）。

**答**：
```javascript
function cachePolicy(rules) {
  return (req, res, next) => {
    const rule = rules[req.route?.path] ?? { level: 'private', maxAge: 0 };
    const level = rule.level === 'public' && req.headers.authorization
      ? 'private' : rule.level;                        // 授权响应强制 private（不改共享的规则对象）
    res.setHeader('Cache-Control',
      level === 'no-store' ? 'no-store'
        : `${level}, max-age=${rule.maxAge}${rule.immutable ? ', immutable' : ''}`);
    if (rule.etag && req.method === 'GET') {           // ETag 协商（304）：只对缓冲式响应；流式响应头发出去了就算不了
      const chunks = []; const { write, end } = res;   // 截获响应体：响应头发出去之前先算 ETag
      const toBuf = (c, enc) => typeof c === 'string' ? Buffer.from(c, typeof enc === 'string' ? enc : undefined)   // res.send 传的是字符串
        : Buffer.isBuffer(c) || c instanceof Uint8Array ? c : null;                                           // 回调之类的非正文忽略
      res.write = (chunk, enc, cb) => { const b = toBuf(chunk, enc); if (b) chunks.push(b); return write.call(res, chunk, enc, cb); };
      res.end = (chunk, enc, cb) => {
        const b = toBuf(chunk, enc); if (b) chunks.push(b);
        if (res.headersSent) return end.call(res, chunk, enc, cb);   // 已经流式写出去了：补不了 ETag
        const etag = `W/"${sha256(Buffer.concat(chunks)).slice(0, 16)}"`;   // 弱 ETag
        res.setHeader('ETag', etag);
        if (req.headers['if-none-match'] === etag) {    // 协商命中：304 不带正文
          res.statusCode = 304; res.removeHeader('Content-Length'); res.removeHeader('Content-Type');
          return end.call(res);
        }
        return end.call(res, chunk, enc, cb);
      };
    }
    res.on('finish', () => {                           // Vary 漏配校验（OPS-216）
      if (req.grayBucket && !res.getHeader('Vary')?.includes('X-Gray-Bucket'))
        alert({ type: 'VARY_MISSING', path: req.path });   // 灰度参与但未 Vary——串缓存风险
    });
    next();
  };
}
```

**评分点**:
- 授权响应强制 private（越权缓存防线——NODE-692 红线）。
- 弱 ETag 协商（304——动态内容）。
- Vary 漏配自动化校验（灰度桶——OPS-216 贯穿联动）。
- 策略分级声明（public/private/no-store per 路由）。

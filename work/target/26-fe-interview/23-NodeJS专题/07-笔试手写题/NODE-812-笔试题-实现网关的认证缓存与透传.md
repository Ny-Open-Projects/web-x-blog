---
title: [NODE-812] 笔试题——实现网关认证缓存（JWT 粗验 + 缓存 + 透传）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-812：手写网关认证

**需求与边界**：
- 需求：网关认证（NODE-649/NODE-701）——① JWT 粗验（签名/过期——alg 白名单 NODE-785）；② 验证缓存（同 token 短窗验证结果缓存——重复请求免验，NODE-640）；③ 上下文透传（user/scopes → ALS/下游 header——NODE-745）；④ 撤销窗口（黑名单——撤销延迟语义，NODE-649）。
- 边界：① 验证缓存的撤销窗口（缓存 TTL ≤ access 剩余寿命——撤销延迟不放大）；② 缓存键 = token hash（不存原始 token——泄露面）；③ 认证失败的区别响应（过期/无效/撤销——客户端行动不同，NODE-785）。

**答**：
```javascript
import { LRUCache } from 'lru-cache';

const authCache = new LRUCache({ max: 10_000 });      // 验证缓存：每条的 TTL 不超过 access token 剩余寿命（最长 30s）
function gatewayAuth() {
  return (req, res, next) => {
    const token = extract(req);
    if (!token) return next(new AppError('AUTH-MISSING', '未登录', { http: 401 }));
    const key = sha256(token).slice(0, 16);            // token hash 键（不存原始——泄露面）
    let decoded = authCache.get(key);
    if (!decoded) {
      try { decoded = verifyJwt(token); }              // alg 白名单（NODE-785）
      catch (e) {                                     // 过期 / 无效分开报：客户端的下一步不一样
        return next(new AppError(e.name === 'TokenExpiredError' ? 'AUTH-EXPIRED' : 'AUTH-INVALID', '登录失效', { http: 401 }));
      }
      if (isRevoked(decoded.jti)) return next(new AppError('AUTH-REVOKED', '已撤销', { http: 401 }));   // 撤销检查（缓存 miss 路径）
      const leftMs = decoded.exp * 1000 - Date.now();  // TTL ≤ access 剩余寿命（撤销延迟不放大——NODE-649）
      if (leftMs > 0) authCache.set(key, decoded, { ttl: Math.min(30_000, leftMs) });
    }
    req.user = decoded;                                // 透传给下游 handler / 出站 header（NODE-745）
    tenantCtx.run({ ...tenantCtx.getStore(), user: decoded.sub, scopes: decoded.scopes }, next);   // 上下文注入
  };
}
```

**评分点**:
- 验证缓存 TTL ≤ access 剩余（撤销延迟不放大——NODE-649）。
- 缓存键 token hash（泄露面最小化）。
- 撤销检查进缓存 miss 路径（撤销窗口语义完整）。
- ALS 注入（NODE-745 联动）。

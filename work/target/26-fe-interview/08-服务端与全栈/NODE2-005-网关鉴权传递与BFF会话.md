---
title: [NODE2-005] 网关到 BFF 的鉴权信息怎么传递？前端登录态全链路怎么设计？
date: 2026-11-28
categories: [Node.js与BFF]
tags: [前端面试, 面试题, Node]
type: 面试题
---

## NODE2-005：网关到 BFF 的鉴权信息怎么传递？前端登录态全链路怎么设计？

**答**：
- 典型链路：浏览器携带 Cookie/Token → API 网关（验签/鉴权/限流）→ 把**用户身份以可信头**传给 BFF（如 `x-user-id`、`x-user-roles`，内网才能写这些头）→ BFF 免验签直接用，只做业务级权限。
- 关键安全点：BFF 必须只信任来自内网网关的请求（网络隔离/共享密钥校验），否则伪造 `x-user-id` 就是越权入口；对外暴露的 BFF 端口要封死或强制走网关。
- 前端登录态选型：Cookie+Session（同域简单、天然防 XSS 读 token）vs JWT（无状态、跨域友好，但要管好存储与过期）。BFF 场景常用「HttpOnly Cookie 存 token，BFF 转发时换头」——token 不暴露给 JS。
- CSRF：用 Cookie 就要防 CSRF（SameSite=Lax/Strict 为主，敏感操作加 CSRF token 或校验 Origin/Referer）；SameSite 不能全依赖，旧浏览器与特殊跳转场景要兜底。
- 过期与续期：前端统一拦截 401 → 静默刷新（refresh token 单飞防并发重复刷新）→ 重放原请求；刷新失败跳登录并保留回跳地址。多标签页下刷新竞态要加锁（BroadcastChannel/localStorage 锁）。
- 登出语义：清 Cookie + 服务端吊销（token 黑名单或短 access TTL），不能只删前端缓存——被偷的 token 仍可用。

```javascript
// BFF 侧：信任网关头 + 单飞刷新
const crypto = require('node:crypto');
function auth(ctx) {
  const uid = ctx.get('x-user-id');
  const sign = ctx.get('x-gateway-sign');
  const roles = ctx.get('x-user-roles') ?? '';
  const expected = crypto.createHmac('sha256', GATEWAY_SECRET)
    .update(`${uid}|${roles}`).digest('hex');
  if (!uid || !sign || sign.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sign), Buffer.from(expected))) {   // 网关签名校验（防伪造头）
    throw new HttpError(401, 'no identity');
  }
  ctx.uid = uid;
  ctx.roles = roles.split(',').filter(Boolean);
}
let refreshPromise = null;                            // 单飞
async function refreshToken() {
  if (!refreshPromise) {
    refreshPromise = fetch('/auth/refresh', { method: 'POST' })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}
```

**追问**：
- 为什么 BFF 不自己验 JWT？——可以，但网关统一验签避免每个 BFF 重复实现、公钥分发和算法不一致问题。
- 多标签页静默刷新竞态怎么解？——单飞 promise + localStorage 锁双保险，见上例。

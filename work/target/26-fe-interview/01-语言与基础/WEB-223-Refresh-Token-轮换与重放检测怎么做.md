---
title: [WEB-223] Refresh Token 轮换与重放检测怎么做？
date: 2026-11-18
categories: [网络与浏览器]
tags: [前端面试, 面试题, 鉴权]
type: 面试题
---

## WEB-223：Refresh Token 轮换与重放检测怎么做？

**答**：
- 轮换（Rotation）：每次用 refresh 换新 access 时，旧 refresh 作废、发新的。目的：refresh 泄漏后攻击者只能用一次。
- 重放检测：refresh 存 Redis，带「是否已用」标记。正常流程：旧 refresh 换新 → 标记已用。若已用的 refresh 再次出现，说明泄漏——吊销该用户全部 token 强制重新登录（OAuth2 规范推荐做法）。
- 实现要点：已用判断必须原子（Redis SETNX / Lua），防止并发换新竞态都成功；token 携带 family ID，重放时可精准吊销整条链；**已用标记的 TTL 要与 refresh 有效期对齐**（否则 TTL 一过，同一个旧 refresh 再来会被当成没��用过而漏检）。
- 前端配合：refresh 请求失败立即登出跳转，不要无限重试；多标签页用 BroadcastChannel/Storage 事件共享新 token。

```javascript
// 服务端轮换 + 重放检测（Redis）
const REFRESH_TTL = 7 * 86400;                 // refresh token 有效期 7 天
async function rotateRefresh(userId, oldToken) {
  const key = `refresh:${userId}:${oldToken}`;
  // 已用标记的 TTL 必须覆盖 refresh 的整个有效期：只留 60s 的话，
  // 60s 之后同一个旧 refresh 再出现会被当成「没用过」而漏检，重放检测形同虚设
  const isNew = await redis.set(key, 'used', 'NX', 'EX', REFRESH_TTL);
  if (!isNew) {
    await redis.del(...await redis.keys(`refresh:${userId}:*`)); // 重放→全吊销
    throw new Error('token 重放，已强制下线');
  }
  const newRefresh = crypto.randomUUID();
  await redis.setex(`refresh:${userId}:${newRefresh}`, REFRESH_TTL, 'active');
  return { newRefresh, access: signAccess(userId) };
}
```

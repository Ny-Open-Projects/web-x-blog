---
title: [NODE-842] 笔试题——实现服务端虚拟排队（令牌发放 + 放行速率）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-842：手写虚拟排队

**需求与边界**：
- 需求：服务端排队（SCN-855 服务端版）——① 排队登记（Redis ZSET 位置——SCN-855 排队页服务端）；② 放行速率（令牌桶恒速放行——系统容量匹配，NODE-641）；③ 位置查询与 ETA（SCN-855）；④ 排队 token 生命周期（SCN-890 续期/过期）。
- 边界：① 排队公平性（先到先得——ZSET score 时间戳）；② 超时退出（token 过期自动移除——SCN-890）；③ 放行速率动态调整（下游容量——NODE-699）。

**答**：
```javascript
const TOKEN_TTL = 600;                                   // 排队 token 10min（SCN-890）
const rankOf = async (key, userId) => { const r = await redis.zrank(key, userId); return r === null ? null : r + 1; };   // 位置从 1 开始
async function joinQueue(activityId, userId) {
  const key = `queue:${activityId}`;
  const added = await redis.zadd(key, Date.now(), userId);   // 先到先得（score 时间戳）
  const tokenKey = `qt:${activityId}:${userId}`;
  if (!added && (await redis.exists(tokenKey))) return { position: await rankOf(key, userId) };   // 重复登记：位置照给
  const token = signToken(`${activityId}:${userId}`);   // token 绑定活动 + 用户，不带出去就没人能查自己的位置
  await redis.setex(tokenKey, TOKEN_TTL, token);
  return { position: await rankOf(key, userId), token, ttl: TOKEN_TTL };
}
async function admitNext(activityId, ratePerSec) {
  const permits = await tokenBucket.take(ratePerSec);    // 这一拍能放几个（令牌桶恒速——NODE-641）
  if (!(permits > 0)) return [];                         // permits 是正整数才查：zrange(key, 0, -1) 会把整条队列放出去
  const key = `queue:${activityId}`;
  const next = await redis.zrange(key, 0, permits - 1);
  const admitted = [];
  for (const u of next) {
    const tokenKey = `qt:${activityId}:${u}`;
    if (!(await redis.exists(tokenKey))) { await redis.zrem(key, u); continue; }   // token 过期：自动出队（SCN-890）
    await redis.publish(`admit:${activityId}`, u);      // 放行通知
    await redis.zrem(key, u); await redis.del(tokenKey);   // 放行后 token 用掉
    admitted.push(u);
  }
  return admitted;
}
// 恒速放行：ratePerSec 跟着下游容量走（NODE-699），下游扩缩容时改它就行
function startAdmitter(activityId, ratePerSec = () => capacityPerSec, intervalMs = 500) {
  const timer = setInterval(() => admitNext(activityId, ratePerSec()).catch((e) => logger.error({ err: e }, 'admit-failed')), intervalMs);
  return () => clearInterval(timer);
}
// 位置 / ETA（SCN-855 排队页服务端）：token 过期或不匹配就不给查
async function position(activityId, userId, token, ratePerSec = capacityPerSec) {
  if (!token || (await redis.get(`qt:${activityId}:${userId}`)) !== token) return { error: 'TOKEN_EXPIRED' };
  const pos = await rankOf(`queue:${activityId}`, userId);
  return pos === null ? { error: 'NOT_IN_QUEUE' } : { pos, eta: Math.ceil((pos - 1) / ratePerSec * 1000) };   // 前面还有 pos - 1 个人
}
```

**评分点**:
- ZSET 先到先得（公平性——score 时间戳）。
- 令牌桶恒速放行（下游容量匹配——NODE-641/NODE-699）。
- token 生命周期（10min 过期——SCN-890）。
- 位置/ETA 查询（SCN-855 排队页服务端）。

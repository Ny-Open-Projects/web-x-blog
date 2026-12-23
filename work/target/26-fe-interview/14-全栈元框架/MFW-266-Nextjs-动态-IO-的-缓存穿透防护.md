---
title: [MFW-266] 动态 IO 的缓存穿透与击穿防护（元框架版）
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 面试题, MFW]
type: 笔试题
---

## MFW-266：缓存穿透与击穿防护

**答**：
- 穿透（查不存在 id 大量打到 DB）：路由层参数校验（uuid 格式先拒——Redis布隆可选）+ notFound 快速返回（占位缓存空值 30s——负缓存）
- 击穿（热 key 过期瞬间并发重建）：单飞（同渲染器进程内 Promise 共享）+ 分布式锁（Redis SET NX——跨实例单飞）+ 逻辑过期（旧值立即回、异步刷新——无空窗）
- 雪崩（同批 key 同时到期）：TTL 加随机抖动（±10%）+ 分批预刷新（临近过期的热 key 主动续）
- 元框架落位：这些语义不该散在组件里——封装进团队 cache 薄层（MFW-242 统一面），业务只见 get(key, { dedupe: true })

```javascript
// 单飞 + 逻辑过期（薄层内实现；store / redis 为示意依赖）
async function getWithGuard(key, fetcher, { ttl = 60_000 } = {}) {
  const cur = await store.get(key)
  if (cur && !isExpiredLogically(cur)) return cur.data          // 逻辑未过期：直接回
  if (cur) {                                                     // 逻辑过期：先回旧值、后台刷新——无空窗
    refreshInBackground(key, fetcher, ttl).catch(() => {})
    return cur.data
  }
  // 物理过期 / 冷启动：没有旧值可用，必须等重建
  const lock = await acquireLock(key)
  if (lock) {
    try { return await rebuild(key, fetcher, ttl) }             // 抢到锁的实例负责重建，其余等它写完
    finally { await releaseLock(key, lock) }
  }
  return waitForRefill(key)                                      // 无旧值等待重建结果
}

async function rebuild(key, fetcher, ttl) {
  const d = await fetcher()
  // 逻辑 ttl + 物理 2×ttl：过期后还有一个 ttl 的窗口能回旧值
  await store.set(key, { data: d, exp: Date.now() + ttl }, 'PX', ttl * 2)
  return d
}

async function refreshInBackground(key, fetcher, ttl) {
  const lock = await acquireLock(key)
  if (!lock) return                                              // 别的实例已在重建，等它写完即可
  try { await rebuild(key, fetcher, ttl) } finally { await releaseLock(key, lock) }
}

const isExpiredLogically = (cur) => Date.now() >= cur.exp

async function acquireLock(key) {
  // 跨实例单飞：SET NX PX。值用随机 token，释放时只删自己的锁
  // （重建超过 3s 锁会自动过期、被别的实例接手，这时不能把别人的锁删掉）
  const token = Math.random().toString(36).slice(2)
  return (await redis.set(`lock:${key}`, token, 'NX', 'PX', 3000)) ? token : null
}

async function releaseLock(key, token) {
  await redis.eval(
    "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end",
    1, `lock:${key}`, token,
  )
}

async function waitForRefill(key, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const hit = await store.get(key)
    if (hit) return hit.data
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error(`cache refill timeout: ${key}`)
}
```

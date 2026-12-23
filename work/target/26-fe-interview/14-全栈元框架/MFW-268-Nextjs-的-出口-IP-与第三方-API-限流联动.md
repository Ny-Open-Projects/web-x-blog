---
title: [MFW-268] 服务端出站调用的限流与重试策略
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, RBL]
type: 笔试题
---

## MFW-268：出站调用限流重试

**答**：
- 问题：SSR 每请求都调第三方 API（汇率/天气）——流量放大（1 用户请求 → N 出站）+ 第三方 429 连坐页面失败
- 防线四层：缓存（同参数 TTL 内复用——Data Cache 天然位）、单飞合并（并发同 key 单请求 MFW-266）、客户端限流器（令牌桶按第三方配额自限——主动节流不触发 429）、降级默认值（429/超时回最近缓存或常量——页面不死）
- 重试礼貌性：只在幂等 GET 重试 + 尊重 Retry-After 头 + 抖动——不礼貌重试会被第三方封 IP
- 配额感知：响应头剩余配额（x-ratelimit-remaining）回写本地令牌桶——自适应降速

```javascript
// 出站包装：缓存 + 单飞 + 令牌桶 + 礼貌重试 + 降级（cache / thirdParty 为示意依赖）
const inflight = new Map();     // 单飞：同 key 并发只打一次
const buckets = new Map();      // 令牌桶：按第三方（key 的冒号前缀）分桶

const PER_MS = { s: 1000, min: 60_000 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 取一个令牌：拿得到返回 0，拿不到返回建议等待的毫秒数
function takeToken(name, { capacity, per = 's' }) {
  const now = Date.now();
  let b = buckets.get(name);
  if (!b) { b = { tokens: capacity, at: now }; buckets.set(name, b); }
  b.tokens = Math.min(capacity, b.tokens + ((now - b.at) / PER_MS[per]) * capacity); // 按时间匀速回填
  b.at = now;
  if (b.tokens < 1) return Math.ceil(((1 - b.tokens) / capacity) * PER_MS[per]);
  b.tokens -= 1;
  return 0;
}

// Retry-After 可以是秒数或 HTTP 日期，由取数层解析好放在 err.retryAfterMs；没有就指数退避 + 随机抖动
function retryAfterMs(err, attempt) {
  if (err.retryAfterMs !== undefined) return Math.max(0, err.retryAfterMs);
  return Math.random() * 200 * 2 ** attempt;
}

const isRetryable = (err) => err.status === 429 || err.status >= 500 || err.status === undefined;

async function withGovernance(key, { fetch: fetcher, ttl = 60_000, scope = 'server', rate, onError, retries = 2 } = {}) {
  const bucket = cache.forScope(scope)                       // scope='server'：跨请求的 Data Cache 位
  const hit = bucket.get(key)
  if (hit && Date.now() - hit.at < ttl) return hit.value     // ① 缓存：同参数 TTL 内复用
  if (inflight.has(key)) return inflight.get(key)            // ② 单飞合并：并发同 key 只打一次

  const p = (async () => {
    for (let attempt = 0; ; attempt++) {
      if (rate) {                                           // ③ 令牌桶：按第三方配额主动节流，不等到 429 才退
        const wait = takeToken(key.split(':')[0], rate)
        if (wait > 0) await sleep(wait)
      }
      try {
        const value = await fetcher()
        bucket.set(key, { value, at: Date.now() })
        return value
      } catch (err) {
        if (attempt >= retries || !isRetryable(err)) {      // 只重试幂等 GET 上的 429 / 5xx / 网络错误
          if (onError) return onError(err)                  // ④ 降级链：最近缓存或常量默认值，页面不死
          throw err
        }
        await sleep(retryAfterMs(err, attempt))             // 尊重 Retry-After + 抖动
      }
    }
  })().finally(() => inflight.delete(key))
  inflight.set(key, p)
  return p
}

async function getRate(date) {
  return withGovernance(`fx:${date}`, {
    fetch: () => thirdParty.fx(date),
    ttl: 300_000, scope: 'server',                            // Data Cache 位
    rate: { capacity: 10, per: 's' },                          // 自限流
    onError: () => cache.stale(`fx:${date}`) ?? FX_DEFAULT,    // 降级链
  })
}
```

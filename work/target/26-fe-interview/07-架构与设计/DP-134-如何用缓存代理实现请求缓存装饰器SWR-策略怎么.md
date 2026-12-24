---
title: [DP-134] 如何用缓存代理实现请求缓存装饰器？SWR 策略怎么加？（高频）
date: 2026-11-17
categories: [设计模式]
tags: [前端面试, 面试题, 21]
type: 面试题
---

## DP-134：如何用缓存代理实现请求缓存装饰器？SWR 策略怎么加？（高频）
**答**：
- 最小实现：高阶函数包住 async 请求，Map 按 key（URL+参数序列化）缓存 Promise 本身——缓存 Promise 天然解决并发去重（同 key 同时发起只发一次）。
- SWR（stale-while-revalidate）：先同步返回旧值提升体感，再后台刷新替换——`useSWR` 的核心机制，本质是缓存代理 + 观察者。
- 失效治理：写操作后按资源前缀失效（invalidate 前缀匹配），避免脏读；TTL 兜底防缓存无限增长。

```javascript
// 补桩：http
const http = { get: async (u) => u };
function withCache(fn, { ttl = 30_000, keyFn = (...args) => JSON.stringify(args) } = {}) {
  const store = new Map();
  const wrapped = (...args) => {
    const key = keyFn(...args);
    const hit = store.get(key);
    if (hit && Date.now() - hit.at < ttl) return hit.promise;
    const promise = fn(...args).catch((e) => { store.delete(key); throw e; });
    store.set(key, { promise, at: Date.now() });
    return promise;
  };
  wrapped.invalidate = (prefix = '') => { for (const key of store.keys()) if (key.includes(prefix)) store.delete(key); };
  wrapped.revalidate = async (...args) => { wrapped.invalidate(keyFn(...args)); return wrapped(...args); };
  return wrapped;
}
```

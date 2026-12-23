---
title: [MFW-402] 笔试：手写请求级 DataCache 读路径（L1→L2→L3 串行）
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
---

## MFW-402：三级读路径
**答**：实现 `createDomainReader({ mem, ttlMs = 30_000 })`：1) L1 请求内 Map（AsyncLocalStorage store——同请求同 key 单飞）；2) L2 进程内 LRU（跨请求，TTL 内复用；容量 500）；3) L3 fetcher；4) 读到 L2/L3 回填上层；5) negCache：L3 null/错误 30s（穿透防护——RBL-426 同款）；6) invalidate(domain) 清 L2 对应前缀+L1 全清。

```javascript
import { AsyncLocalStorage } from 'node:async_hooks'
const als = new AsyncLocalStorage()      // store: Map（请求级 L1）

// 请求入口建立请求域：同请求多次 read 共享同一 L1 Map；请求结束随上下文销毁
export function withRequestScope(fn) { return als.run(new Map(), fn) }
function withReq(fn) { const cur = als.getStore(); return cur ? fn() : als.run(new Map(), fn) }

function createLru(limit = 500) {        // L2 进程内 LRU：TTL + 容量双约束
  const m = new Map()
  return {
    get(key) {
      const e = m.get(key)
      if (!e) return undefined
      if (e.exp <= Date.now()) { m.delete(key); return undefined }
      m.delete(key); m.set(key, e)       // 命中后移到队尾（LRU）
      return e.value
    },
    set(key, value, ttlMs) {
      if (m.has(key)) m.delete(key)
      m.set(key, { value, exp: Date.now() + ttlMs })
      while (m.size > limit) m.delete(m.keys().next().value)
    },
    clearPrefix(prefix = '') { for (const k of [...m.keys()]) if (k.startsWith(prefix)) m.delete(k) },
    clear() { m.clear() },
  }
}

export function createDomainReader({ mem = createLru(500), ttlMs = 30_000, negMs = 30_000 } = {}) {
  const neg = new Map()
  return {
    read: (key, fetcher) => withReq(() => {
      const l1 = als.getStore()
      if (l1.has(key)) return l1.get(key)                     // ① L1 命中（值是 Promise，并发同 key 天然单飞）
      const negHit = neg.get(key)
      if (negHit && Date.now() - negHit.t < negMs) return Promise.resolve(null) // ⑤ 负缓存：不写 L1，过期后同请求可重试
      const p = (async () => {
        const l2hit = mem.get(key)
        if (l2hit !== undefined) return l2hit                 // ② L2 命中（TTL + LRU 容量由 mem 管）
        try {
          const v = await fetcher()                           // ③ L3 回源
          if (v == null) neg.set(key, { t: Date.now() })
          else { neg.delete(key); mem.set(key, v, ttlMs) }    // 回填 L2
          return v
        } catch (e) {
          neg.set(key, { t: Date.now() })
          throw e
        }
      })()
      l1.set(key, p)                                          // L1 存 Promise：并发同 key 共享同一 L3 请求
      p.catch(() => { if (l1.get(key) === p) l1.delete(key) }) // 失败从 L1 移除，允许同请求后续重试
      return p
    }),
    invalidate: (prefix = '') => {                            // ⑥ L2 前缀清理 + 当前请求 L1 全清 + 负缓存前缀清
      mem.clearPrefix(prefix)
      for (const k of [...neg.keys()]) if (k.startsWith(prefix)) neg.delete(k)
      const l1 = als.getStore()
      if (l1) l1.clear()
    },
  }
}
```
**评分点**：
- L1 存 Promise 而非值（同请求并发同 key 天然单飞——不重复打 L3）
- L2 TTL+容量双约束；回填只向更近层（不跨层污染）
- 负缓存短 TTL（新数据创建后生效延迟可控）
- invalidate 分层清（L2 前缀 + 请求级随生命周期自然净）

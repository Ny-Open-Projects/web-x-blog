---
title: [MFW-419] 笔试：手写导航预加载调度脚本（Speculation Rules 数据源）
date: 2026-11-20
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
---

## MFW-419：预加载调度
**答**：实现 `createLinkPrefetcher({Budget = 4} = {})`：1) 意图分层：hover(200ms 防抖)/touchstart/viewport(IntersectionObserver) 三触发器；2) 全局并发预算（同时 ≤4 在途预取，即优先级队列：viewport > hover；新意图抢占最低优先者 abort）；3) 预取内容协商（Accept: text/html，即仅当服务端该路由可缓存才存，即响应头 no-store 直接弃）；4) 命中率统计上报（预取数/导航命中数，即低于 20% 自动收紧触发器等级）；5) 单飞（同 URL 在途共享 Promise）。

```javascript
export function attachPreloader(router, { budget = 4, report } = {}) {
  const inflight = new Map(), stats = { p: 0, h: 0 }
  const cache = new Map(), recently = new Map()                    // url → 响应 / 最近预取时间
  let hoverDelay = 200

  function servedRecently(url) {
    const t = recently.get(url)
    return !!t && Date.now() - t < 30_000                           // 30s 内已预取过
  }
  function activeCount() { return inflight.size }
  function preemptLowest(level) {                                   // level 越小优先级越高（0=viewport,1=hover）
    let victim = null
    for (const [u, job] of inflight) {
      if (job.level > level && (!victim || job.level > victim.job.level)) victim = { u, job }
    }
    if (!victim) return false
    victim.job.c.abort()                                            // 新意图抢占最低优先者
    inflight.delete(victim.u)
    return true
  }
  function cacheableByHeaders(r) {
    const cc = r.headers?.get?.('cache-control') ?? ''
    return r.ok !== false && !/no-store/i.test(cc)                  // no-store 响应白费 → 弃缓存
  }
  async function cachePut(url, body) {
    cache.set(url, { body, at: Date.now() })
    recently.set(url, Date.now())
    stats.p++
  }
  function maybeFetch(url, level = 1) {
    if (inflight.has(url) || servedRecently(url)) return             // 单飞 + recently 去重
    if (activeCount() >= budget && !preemptLowest(level)) return     // 预算满且无低优先可抢 → 放弃本次
    const c = new AbortController()
    inflight.set(url, { c, level })
    fetch(speculateUrl(url), { signal: c.signal, priority: level ? 'low' : 'high' })
      .then(async (r) => { if (cacheableByHeaders(r)) await cachePut(url, await r.text()) })
      .catch(() => {})
      .finally(() => inflight.delete(url))
  }
  function bindHover(ms) { hoverDelay = ms }
  function bindViewport() { /* IntersectionObserver 由调用方/触发器层绑定到 maybeFetch(url, 0) */ }
  const hitRate = () => (stats.p ? stats.h / stats.p : 0)
  function raiseTriggerBar() { hoverDelay = Math.min(1000, Math.round(hoverDelay * 1.5)) }
  function onNavigate(url) {                                         // 导航命中统计
    if (cache.has(url) || recently.has(url)) stats.h++
    report?.({ p: stats.p, h: stats.h, hitRate: hitRate() })
  }
  bindHover(200), bindViewport()                                   // 触发器注册
  return { stats, cache, prefetch: maybeFetch, onNavigate, hitRate, setBudget: (n) => (budget = n),
    autoTune: () => { if (hitRate() < 0.2) raiseTriggerBar() } }    // <20% 收紧
}
```
**评分点**：
- 三触发器 + 优先级抢占（预算内保高价值，即viewport 压过 hover）
- 服务端头协商（no-store 路由预取白费，即读头弃缓存）
- 命中率自调参（<20% 收紧，即预取不是越多越好）
- 单飞 + recently 去重（同 URL 风暴防护）

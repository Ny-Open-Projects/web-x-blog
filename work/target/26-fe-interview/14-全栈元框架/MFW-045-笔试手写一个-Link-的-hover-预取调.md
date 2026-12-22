---
title: [MFW-045] 笔试：手写路由预取调度器（IO 预算 + 去重 + 失效）
date: 2026-11-17
categories: [全栈元框架]
tags: [前端面试, 笔试题, MFW]
type: 笔试题
duplicate_of: RBL-770   # 与 RBL-770 语义重复，保留该条即可
---

## MFW-045：笔试：手写路由预取调度器（IO 预算 + 去重 + 失效）
**答**：实现 `createPrefetcher(fetchPayload)`：`observe(url)` 将视口内链接入队；并发上限 N（IO 预算），超出的排队；`hover(url)` 把该 url 提到队首；同 url 去重（已完成或进行中不重复请求）；`invalidate(url)` 清除缓存允许重新预取；页面隐藏（visibilitychange）暂停调度。

```javascript
function createPrefetcher(fetchPayload, { concurrency = 4, ttl = 60_000 } = {}) {
  const cache = new Map();     // url -> { token, promise, value, fetchedAt }
  const queue = [];            // 待取的 { url, token }
  let running = 0;
  let paused = false;

  function enqueue(url, front = false) {
    const cur = cache.get(url);
    if (cur?.promise) return;                              // 进行中：去重
    if (cur && Date.now() - cur.fetchedAt < ttl) return;   // 已完成且未过期：去重（TTL 过了才允许重取）
    const item = { url, token: {} };                       // token 标记「这一轮预取」，失效后旧任务作废
    cache.set(url, { token: item.token, promise: null, value: undefined, fetchedAt: 0 }); // 占位防重复入队
    front ? queue.unshift(item) : queue.push(item);
    pump();
  }

  function pump() {
    if (paused) return;
    while (running < concurrency && queue.length) {
      const { url, token } = queue.shift();
      if (cache.get(url)?.token !== token) continue;       // 排队期间已被 invalidate：这条过期任务直接跳过
      running += 1;
      const promise = Promise.resolve()
        .then(() => fetchPayload(url))                     // 包一层：fetchPayload 同步抛错也走拒绝分支，running 不会漏记
        .then((value) => {
          if (cache.get(url)?.token === token) cache.set(url, { token, promise: null, value, fetchedAt: Date.now(), done: true });
          return value;
        }, (err) => {
          if (cache.get(url)?.token === token) cache.delete(url); // 失败：清占位，允许重试
          throw err;
        })
        .finally(() => { running -= 1; pump(); });
      promise.catch(() => {});                             // 预取失败不冒泡成未处理拒绝；导航方用 get(url) 自己处理
      cache.set(url, { token, promise, value: undefined, fetchedAt: 0 });
    }
  }

  // hover：把该 url 提到队首（已在队列里但还没开始的挪位置；在进行中或已缓存的不动）
  function prioritize(url) {
    const i = queue.findIndex((it) => it.url === url);
    if (i > 0) queue.unshift(queue.splice(i, 1)[0]);
    else if (i < 0) enqueue(url, true);
  }

  return {
    observe: (url) => enqueue(url),          // 视口进入：正常排队
    hover: (url) => prioritize(url),         // hover：插队
    get: (url) => {                          // 导航时复用预取结果：进行中给 Promise，已完成给已解决的 Promise，还在排队的没有
      const e = cache.get(url);
      return e?.promise ?? (e?.done ? Promise.resolve(e.value) : undefined);
    },
    invalidate: (url) => cache.delete(url),  // 失效：写操作后调用（在途请求回来也不会再写进缓存）
    pause: (v) => { paused = v; if (!v) pump(); },
  };
}

// 视口观察 + hover 插队 + 页面隐藏暂停（浏览器侧安装，模块加载时不执行）
function installLinkPrefetch(prefetcher) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.isIntersecting && prefetcher.observe(e.target.href));
  }, { rootMargin: '200px' });
  document.querySelectorAll('a[href]').forEach((a) => {
    io.observe(a);
    a.addEventListener('pointerenter', () => prefetcher.hover(a.href));
  });
  document.addEventListener('visibilitychange', () =>
    prefetcher.pause(document.hidden));
  return () => io.disconnect();
}

// **评分点**
// 1. 并发预算：running/concurrency 控制同时在飞请求数，避免视口内 50 个 Link 打爆网络。
// 2. 去重完整：进行中（占位 promise）与已完成（带 TTL）都不重复；失败要清除占位允许重试。
// 3. hover 插队：队列 unshift 体现优先级调度思想。
// 4. visibilitychange 暂停 + 恢复后 pump 续跑——生命周期意识。
```

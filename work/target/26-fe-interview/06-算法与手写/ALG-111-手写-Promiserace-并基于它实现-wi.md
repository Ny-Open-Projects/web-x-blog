---
title: [ALG-111] 手写 Promise.race，并基于它实现 `withTimeout(promise, ms)` 接口超时降级，超时就放弃请求改用本地缓存数据？
date: 2026-11-17
categories: [场景算法]
tags: [前端面试, 笔试题, 15]
type: 笔试题
---

## ALG-111：手写 Promise.race，并基于它实现 `withTimeout(promise, ms)` 接口超时降级，超时就放弃请求改用本地缓存数据？
**答**：race 让所有 Promise 竞争，第一个 settle 的决定整体结果（成功或失败都算），这一点展开说。withTimeout 构造一个 ms 后 reject 的定时器 Promise 与业务 Promise 同跑；注意超时后要 `clearTimeout` 防泄漏，并且 race 不会取消败者，真正的请求中断需要 AbortController 配合（见 ALG-166）。时间 O(1)，空间 O(n)。

```javascript
// 补桩：教材前置的 MyPromise 最小实现（支持 resolve/then/catch/finally）
class MyPromise {
  constructor(exec) {
    this.state = 'pending'; this.value = undefined; this.cbs = [];
    const resolve = (v) => { if (this.state !== 'pending') return; this.state = 'fulfilled'; this.value = v; this.cbs.forEach(c => c.ok(v)); };
    const reject = (e) => { if (this.state !== 'pending') return; this.state = 'rejected'; this.value = e; this.cbs.forEach(c => c.err(e)); };
    try { exec(resolve, reject); } catch (e) { reject(e); }
  }
  then(ok, err) {
    return new MyPromise((res, rej) => {
      const onOk = (v) => { try { res(ok ? ok(v) : v); } catch (e) { rej(e); } };
      const onErr = (e) => { try { err ? res(err(e)) : rej(e); } catch (x) { rej(x); } };
      if (this.state === 'fulfilled') onOk(this.value);
      else if (this.state === 'rejected') onErr(this.value);
      else this.cbs.push({ ok: onOk, err: onErr });
    });
  }
  catch(fn) { return this.then(null, fn); }
  finally(fn) { return this.then(v => { fn(); return v; }, e => { fn(); throw e; }); }
}
MyPromise.resolve = v => (v instanceof MyPromise ? v : new MyPromise(r => r(v)));
MyPromise.reject = e => new MyPromise((_, r) => r(e));

MyPromise.race = function (list) {
  return new MyPromise((resolve, reject) => {
    for (const p of list) MyPromise.resolve(p).then(resolve, reject); // 第一个 settle 定胜负
  });
};
// 接口超时降级：3s 拿不到数据就用本地缓存
function withTimeout(p, ms, fallback) {
  let timer;
  const timeout = new MyPromise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return MyPromise.race([p, timeout])
    .catch(e => (e.message === 'timeout' ? fallback : Promise.reject(e)))
    .finally(() => clearTimeout(timer)); // 防定时器泄漏
}
// withTimeout(fetchBanner(), 3000, cachedBanner)
```

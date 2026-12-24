---
title: [ALG-112] 手写 Promise.allSettled：仪表盘并发拉 8 个数据源，部分挂了也要把成功的数据先渲染出来，失败的格子单独显示重试按钮。如何拿到每个的最终状态？
date: 2026-11-17
categories: [场景算法]
tags: [前端面试, 笔试题, 15]
type: 笔试题
---

## ALG-112：手写 Promise.allSettled：仪表盘并发拉 8 个数据源，部分挂了也要把成功的数据先渲染出来，失败的格子单独显示重试按钮。如何拿到每个的最终状态？
**答**：与 all 的区别是不短路：每个 Promise 的结果都包装成 `{ status, value | reason }`，全部 settle 后一次性 resolve。实现上每个 then 里无论成败都计数，到达总数 resolve。时间 O(n)，空间 O(n)。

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

MyPromise.allSettled = function (list) {
  return new MyPromise(resolve => {
    const items = Array.from(list);
    const results = new Array(items.length);
    let count = 0;
    if (!items.length) return resolve(results);
    items.forEach((p, i) => {
      MyPromise.resolve(p).then(
        v => { results[i] = { status: 'fulfilled', value: v }; },
        e => { results[i] = { status: 'rejected', reason: e }; }
      ).then(() => {                 // 成败都走到这里再计数
        if (++count === items.length) resolve(results);
      });
    });
  });
};
// allSettled(tasks).then(rs => rs.filter(r => r.status === 'rejected').forEach(retry))
```

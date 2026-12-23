---
title: [RBL-105] 笔试：手写懒评估值对象（Lazy Vc 模拟）
date: 2026-11-18
categories: [Rust系构建工具]
tags: [前端面试, 笔试题, RBL]
type: 笔试题
---

## RBL-105：笔试：手写懒评估值对象（Lazy Vc 模拟）
**答**：实现 lazy(factory)：1) 返回 { get } ——首次 get 才执行 factory，之后返回缓存值；2) 支持链式 map(fn)：延迟到 get 时才逐级求值（中间不产生中间值对象）；3) 多处引用同一 lazy 实例只算一次（单飞：并发 get 合并）；4) 失效 invalidate() 后重新惰性求值；5) 统计 evaluations 次数验证惰性。

```javascript
function lazy(factory) {
  let value, done = false, promise = null, gen = 0;
  const dependents = new Set();        // map 派生的下游 cell：上游失效时级联作废
  const state = { evaluations: 0 };

  const cell = {
    state,
    async get() {
      if (done) return value;
      if (!promise) {                    // 单飞：并发 get 共享同一次求值
        const myGen = gen;               // 代际令牌：失效后旧求值结果不写回缓存
        const p = (async () => {
          state.evaluations++;
          const v = await factory();
          if (myGen === gen) { value = v; done = true; }
          return v;
        })();
        promise = p;
        const clear = () => { if (promise === p) promise = null; };
        p.then(clear, clear);            // 失败或被作废后允许重新求值；用双参 then 避免派生未处理 rejection
      }
      return promise;
    },
    map(fn) {
      // 链式惰性：本 cell 之上包一层新 cell，get 时才级联求值；上游失效会级联作废下游
      const child = lazy(async () => fn(await cell.get()));
      dependents.add(child);
      return child;
    },
    invalidate() {
      gen++; done = false; value = undefined; promise = null;   // 作废在途求值
      for (const d of dependents) d.invalidate();
    },
  };
  return cell;
}
module.exports = { lazy };

// 验证
// const a = lazy(() => { console.log('compute a'); return 42; });
// const b = a.map(x => x * 2);
// // 此处未打印 —— 完全惰性
// await b.get(); // 打印 compute a，得 84
// await b.get(); // 不再打印（缓存）
// a.invalidate(); b.get(); // 重算
```
**评分点**：
- 首次 get 才求值 + 缓存（惰性语义）。
- 单飞：并发 get 合并为一次 factory 执行（promise 复用）。
- map 链式惰性（不产生中间求值）。
- invalidate 重置状态。
- 能类比 turbo-tasks 的 Vc<T>：值 + 惰性 + 可失效正是该抽象，evaluations 计数验证"未消费不计算"。

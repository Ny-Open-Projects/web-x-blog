---
title: [WCN-064] effect 的调度与批处理（batching）是怎么做的？为什么需要微任务队列？
date: 2026-11-19
categories: [去框架化组件]
tags: [前端面试, 面试题, Signals]
type: 面试题
---

## WCN-064：effect 的调度与批处理（batching）是怎么做的？为什么需要微任务队列？

**答**：
- 问题：一次事件里连续改 3 个 signal，若每次写入都立刻跑 effect，会执行 3 次（渲染 3 帧、读 3 次中间态）。
- 方案：写入不直接执行 effect，而是把 effect 放进微任务队列（Set 去重），当前同步代码跑完后统一 flush——这就是自动批处理；显式 `batch(fn)` 可把跨异步段也合并。
- flush 顺序：按依赖图拓扑——上游 computed 先于下游 effect，避免一个 effect 跑多次；实现上用 epoch/版本号判断"该 effect 在本批次是否已执行"。
- 深层原因：微任务在浏览器绘制前执行，所以批处理不影响同一帧内的视觉一致性；同时避免了同步递归（effect 内改 signal 再次触发 effect 的无限循环风险）。
- 边界：`effect` 内同步读自己的输出 signal 可能造成循环依赖，实现需检测并告警；flush 期间新写入会进入下一批。

```javascript
const queue = new Set();
let flushing = false;
let depth = 0;                          // 显式 batch 的嵌套深度：> 0 时先不调度 flush
let nextOrder = 0;                     // 注册序：近似拓扑序（上游先注册先执行）

function schedule(effect) {
  queue.add(effect);                    // Set 天然去重：同一批次里同一个 effect 只留一份
  if (!flushing && depth === 0) {
    flushing = true;
    queueMicrotask(flush);              // 本同步段结束后统一执行
  }
}

function flush() {
  const batched = [...queue]; queue.clear();
  flushing = false;                     // flush 期间的新写入会进入下一批
  batched.sort((a, b) => a.order - b.order);   // 拓扑序（简化：注册序）：上游 computed 先于下游 effect
  for (const eff of batched) eff.run();
}

// 显式 batch：跨 await 的多段写入也合并成一次 flush
async function batch(fn) {
  depth += 1;
  try { return await fn(); }
  finally {
    depth -= 1;
    if (depth === 0 && queue.size) { flushing = true; queueMicrotask(flush); }
  }
}

// ---- 最小 signal / effect，用来演示 ----
function createSignal(value) {
  const subs = new Set();
  return {
    get value() { return value; },
    set value(next) { value = next; for (const eff of subs) schedule(eff); },
    subs,
  };
}
function effect(fn, deps) {
  const eff = { order: nextOrder++, run: fn };   // run 里再写 signal 只会把自己排进下一批，不会同步递归
  for (const d of deps) d.subs.add(eff);
  eff.run();
  return eff;
}

// 三个写入 → effect 只跑一次（首次同步执行算 1 次，微任务里统一 flush 后是 2 次，而不是 4 次）
const a = createSignal(0), b = createSignal(0), c = createSignal(0);
let runs = 0;
effect(() => { runs += 1; a.value + b.value + c.value; }, [a, b, c]);
batch(() => { a.value = 1; b.value = 2; c.value = 3; });
```

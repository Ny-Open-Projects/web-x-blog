---
title: [NODE-001] Node 的事件循环有哪六个阶段？与浏览器的事件循环有什么区别？
date: 2026-11-17
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-001：Node 的事件循环有哪六个阶段？与浏览器的事件循环有什么区别？
**答**：
- 六阶段依次为：**timers**（执行 `setTimeout`/`setInterval` 到期回调）→ **pending callbacks**（执行上一轮延迟的 I/O 回调）→ **idle, prepare**（内部使用）→ **poll**（获取新 I/O 事件，执行 I/O 回调，必要时阻塞等待）→ **check**（执行 `setImmediate` 回调）→ **close callbacks**（执行 `close` 事件回调，如 `socket.on('close')`）。
- 每个阶段是一个 FIFO 回调队列；Node 11+ 在**每个回调执行完后**（以及阶段切换时）都会清空 microtask 队列（`process.nextTick` 优先级最高，其次 Promise），并非只在阶段边界清空。
- 与浏览器的差异：浏览器没有多阶段模型（宏任务+微任务，且由渲染进程主导），Node 有阶段划分和 `process.nextTick` 这个独立队列；浏览器中 `setImmediate` 不存在，Node 中 `setTimeout(fn, 0)` 与 `setImmediate` 在主模块中顺序不确定，但在 I/O 回调中 `setImmediate` **总是先于** `setTimeout` 执行（因为 poll 阶段后进入 check 阶段）。
- 高频压轴：要求能画出六阶段图并解释 poll 阶段的阻塞与 `timers` 的系统调用差异（定时器精度受 OS 影响，不保证精确）。

```javascript
// 事件循环六阶段与经典顺序验证
const fs = require('fs');

setTimeout(() => console.log('[timers] 主模块 setTimeout'), 0);
setImmediate(() => console.log('[check] 主模块 setImmediate'));
fs.readFile(__filename, () => {
  // 在 I/O 回调（poll 阶段内）中，setImmediate 一定先于 setTimeout
  setImmediate(() => console.log('[check] I/O 内 setImmediate 先执行'));
  setTimeout(() => console.log('[timers] I/O 内 setTimeout 后执行'), 0);
});
Promise.resolve().then(() => console.log('[microtask] 同步代码后立即清空'));
// 输出顺序：同步代码 → 微任务 → 主模块 timers/check（两者顺序不确定）→ I/O 内 check → timers

console.log('0. 同步代码最先执行');
```

```mermaid
flowchart LR
    A["入口同步代码"] --> B["timers 阶段"]
    B --> C["pending callbacks 阶段"]
    C --> D["idle prepare 阶段"]
    D --> E["poll 阶段"]
    E --> F["check 阶段"]
    F --> G["close callbacks 阶段"]
    G --> B
    B -.清空微任务.-> B1["nextTick 队列 优先于 Promise 队列"]
    F -.清空微任务.-> F1["nextTick 队列 优先于 Promise 队列"]
```

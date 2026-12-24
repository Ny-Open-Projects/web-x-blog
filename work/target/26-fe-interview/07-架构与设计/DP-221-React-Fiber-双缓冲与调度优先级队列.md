---
title: [DP-221] 源码识别：React Fiber 双缓冲与调度优先级队列？
date: 2026-11-19
categories: [设计模式]
tags: [前端面试, 面试题, 21]
type: 面试题
---

## DP-221：源码识别：React Fiber 双缓冲与调度优先级队列？
**答**：
- 备忘录/双缓冲：current 树与 workInProgress 树两份快照交替，alternate 指针互指——可中断渲染靠"从快照恢复"（DP-153 备忘录思想的调度级实现）。
- 优先级队列：update 队列按 lane（优先级位图）排序，调度器（Scheduler）用最小堆按 expirationTime 取任务——高优先级插队、低优先级饥饿防范。
- 状态机：fiber 的 tag/lanes/effectsFlags 编码节点所处阶段（render → commit），可中断点在 render 阶段。
- 识别要点：能说清"lane 是优先级 + 批次的双重编码"，以及 commit 阶段不可中断的原因（DOM 一致性）。

```javascript
// 补桩：MinHeap/调度环境
class MinHeap {
  constructor(cmp) { this.cmp = cmp; this.a = []; }
  get size() { return this.a.length; }
  push(x) { this.a.push(x); this.a.sort(this.cmp); }
  pop() { return this.a.shift(); }
}
const now = () => 0, priorityTimeoutMap = { high: 0, normal: 5000 };
const requestAnimationFrame = (fn) => fn(), commitRoot = () => {};
const hasHigherPriorityArrived = () => false;
const taskQueue = new MinHeap((a, b) => a.expirationTime - b.expirationTime);
function scheduleCallback(priority, callback) {
  const expirationTime = now() + priorityTimeoutMap[priority];
  taskQueue.push({ callback, expirationTime });
}
function workLoop(deadline) {
  while (taskQueue.size && !shouldYield(deadline)) { taskQueue.pop().callback(); }
  if (taskQueue.size) requestAnimationFrame(workLoop); else commitRoot();
}
function shouldYield(deadline) { return deadline.timeRemaining() < 1 || hasHigherPriorityArrived(); }
```

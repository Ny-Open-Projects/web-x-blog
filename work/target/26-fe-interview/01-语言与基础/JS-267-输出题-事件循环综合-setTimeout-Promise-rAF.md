---
title: [JS-267] 输出题：事件循环综合（setTimeout/Promise/rAF）
date: 2026-11-19
categories: [JavaScript]
tags: [前端面试, 笔试题, 事件循环]
type: 笔试题
---

## JS-267：输出题：事件循环综合

**题目**：写出下列代码的完整输出顺序，并解释每一层的调度原因。

**答**：
```javascript
console.log('A');
setTimeout(() => console.log('B'), 0);
Promise.resolve()
  .then(() => { console.log('C'); setTimeout(() => console.log('D'), 0); })
  .then(() => console.log('E'));
requestAnimationFrame(() => console.log('F'));
queueMicrotask(() => console.log('G'));
console.log('H');
```
```
输出：A H C G E（F/B/D 依帧调度时机）
解释：
1. 同步：A、H
2. 微任务清空（含嵌套）：C（注册 D 的 setTimeout）→ G（G 注册晚于 C，同队列按注册序）→ E（C 之后注册的 then 入队）
3. F（rAF）属于渲染步骤；B、D 为宏任务 FIFO，但 rAF 是否早于首个 0ms 定时器取决于渲染机会，三者时机相关
关键：then 链的第二段要等第一段执行完才入队；Promise.then 与 queueMicrotask 同属微任务队列，按注册序执行。
```

**评分点**：
- 完整顺序正确（微任务嵌套与 then 链的入队时序是难点）
- rAF 属于渲染步骤，但其相对宏任务的顺序依帧时机、并非绝对（能指出这点是加分）
- setTimeout 注册顺序决定宏任务先后
- 能画「同步→微任务→渲染→宏任务」的轮次图（加分）

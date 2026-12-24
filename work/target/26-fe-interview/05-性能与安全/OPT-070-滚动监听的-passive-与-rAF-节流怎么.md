---
title: [OPT-070] 滚动监听的 passive 与 rAF 节流怎么组合才完整？
date: 2026-11-17
categories: [性能优化]
tags: [前端面试, 面试题, 12]
type: 面试题
---

## OPT-070：滚动监听的 passive 与 rAF 节流怎么组合才完整？

**答**：
- passive 告诉浏览器"回调不会 preventDefault"，滚动本身不再等 JS 回调，消除**输入延迟**；rAF 节流保证回调一帧一次，消除**重复计算**。两者解决的是不同问题，必须组合。
- 不组合的两种半吊子：只 passive 不节流——每秒几百次回调照样烧 CPU；只节流不 passive——每次滚动仍被回调同步阻塞。
- passive 有自动场景：window/document/body 上的 wheel/touch 监听 Chrome 默认 passive；但绑定在子元素上不自动，必须显式传。
- 需要 `preventDefault` 的场景（下拉刷新、自定滚动）不能 passive，此时把"阻止默认"与"计算"拆开：先同步阻止，再 rAF 里计算。

```javascript
// 补桩：passive + rAF 节流示意
const window = { scrollY: 100, addEventListener: (e, fn, o) => { (window.handlers ??= {})[e] = fn; } };
const document = { querySelector: () => ({ addEventListener: (e, fn, o) => {} }) };
const progress = { style: {} };
const docHeight = 1000;
const rafThrottle = (fn) => fn;
const dragHandle = (y) => y;
const requestAnimationFrame = (fn) => fn();
let pendingY = 0;
const updatePullUI = (y) => y;
let pullingDown = false;
// 一一对应：passive + rAF 组合的三种典型写法
const onScrollCalc = () => {
  progress.style.transform = `scaleX(${window.scrollY / docHeight})`;
};
window.addEventListener('scroll', rafThrottle(onScrollCalc), { passive: true });
document.querySelector('.drawer').addEventListener('touchmove', rafThrottle((e) => {
  dragHandle(e.touches[0].clientY);
}), { passive: true });
const gestureEl = document.querySelector('.pull-refresh');
gestureEl.addEventListener('touchmove', (e) => {
  if (pullingDown) e.preventDefault();
  pendingY = e.touches[0].clientY;
  requestAnimationFrame(() => updatePullUI(pendingY));
}, { passive: false });
```

---
title: [OPT-177] View Transitions API 如何优化跨路由/跨状态动画的性能？
date: 2026-11-17
categories: [性能优化]
tags: [前端面试, 面试题, 12]
type: 面试题
---

## OPT-177：View Transitions API 如何优化跨路由/跨状态动画的性能？

**答**：
- 传统路由过渡要手写两套 DOM 同步动画，View Transitions 由浏览器截屏新旧状态做交叉动画，开发者只声明，动画全程合成器驱动。
- `document.startViewTransition(callback)` 用法：callback 里做 DOM 更新，浏览器自动捕获旧快照 → 更新 → 新快照 → 动画过渡；通过 `::view-transition-old/new()` 伪元素自定义动画。
- 性能要点：只对"状态切换"使用（路由/Tab 切换），高频更新（拖拽/输入）不要用；快照期间页面冻结，callback 要短；给共享元素命名 `view-transition-name` 实现元素级飞入。
- 兼容降级：不支持时直接执行 callback（无动画），用特性检测包裹，不阻塞功能。

```javascript
// 补桩：View Transition（修前 router/document 未定义）
const document = { startViewTransition: (fn) => fn() };
const router = {
  listeners: {},
  addEventListener(e, fn) { this.listeners[e] = fn; },
  render: async (url) => url,
};
const coverEl = { style: {} }, detailCover = { style: {} };
const itemId = 'i1';
function navigateWithTransition(updateFn, sharedElName) {
  if (!document.startViewTransition) return updateFn();
  return document.startViewTransition(updateFn);
}
router.addEventListener('navigate', e => {
  if (!e.canTransition || e.hashChange) return;
  e.intercept({
    async handler() {
      await navigateWithTransition(async () => {
        await router.render(e.destination.url);
      });
    },
  });
});
coverEl.style.viewTransitionName = `cover-${itemId}`;
detailCover.style.viewTransitionName = `cover-${itemId}`;
```

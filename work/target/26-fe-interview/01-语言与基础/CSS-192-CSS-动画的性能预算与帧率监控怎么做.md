---
title: [CSS-192] CSS 动画的性能预算与帧率监控怎么做？
date: 2026-11-17
categories: [CSS]
tags: [前端面试, 面试题, 03]
type: 面试题
---

## CSS-192：CSS 动画的性能预算与帧率监控怎么做？

**答**：
- 预算基线：交互动画响应 ≤ 100ms、过渡 200~300ms、每帧主线程脚本 ≤ 8ms（60fps 留一半给渲染）。
- 监控手段：rAF 间隔统计（60fps 基准 16.7ms，间隔超预算记掉帧，预算可配）、PerformanceObserver 的 longtask、DevTools Performance 面板回放。
- 只允许 transform/opacity/filter 进合成器；width/top/left 触发 layout 的动画属性一律白名单拦截。
- 生产监控：采样上报掉帧率与 longtask 分布，配合 CI 里的 trace 对比防劣化。

```javascript
// 1. 帧率监控：rAF 间隔统计
function startFpsMonitor(report, { budgetMs = 16.7, intervalMs = 5000 } = {}) {
  let last = performance.now(), frames = 0, dropped = 0, raf = 0;
  function tick(now) {
    const dt = now - last;
    last = now;
    frames++;
    if (dt > budgetMs) dropped++;       // 60fps 基准 16.7ms，超过即掉帧（要 50fps 口径可传 20）
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  const timer = setInterval(() => {
    report('fps', { dropRate: frames ? dropped / frames : 0, frames });  // 采样上报掉帧率（窗口内一帧都没有时报 0）
    frames = 0; dropped = 0;
  }, intervalMs);
  return () => { cancelAnimationFrame(raf); clearInterval(timer); };
}

// 2. 长任务监控：主线程阻塞来源
function observeLongTasks(report) {
  const po = new PerformanceObserver(list => {
    for (const e of list.getEntries()) report('longtask', e.duration);
  });
  po.observe({ entryTypes: ['longtask'] });
  return () => po.disconnect();
}

// 3. 动画属性白名单（审查脚本示意）
const okProps = ['transform', 'opacity', 'filter'];
const metaProps = ['offset', 'computedOffset', 'easing', 'composite'];   // getKeyframes() 自带的元属性，不是样式属性
function auditAnimation(name) {
  const keyframes = document.getAnimations()
    .find(a => a.animationName === name)?.effect?.getKeyframes() || [];
  const bad = new Set();
  for (const kf of keyframes) {
    for (const prop of Object.keys(kf)) {
      if (!okProps.includes(prop) && !metaProps.includes(prop)) bad.add(prop);
    }
  }
  for (const prop of bad) console.warn(`动画 ${name} 使用了非合成属性 ${prop}`);
  return [...bad];
}
```

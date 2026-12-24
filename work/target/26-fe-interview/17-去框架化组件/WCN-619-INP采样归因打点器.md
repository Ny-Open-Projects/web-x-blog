---
title: [WCN-619] 笔试：实现元素库的 INP 采样与归因打点器（事件延迟采集 + 归因到组件）
date: 2026-11-23
categories: [去框架化组件]
tags: [前端面试, 笔试题, WCN]
type: 笔试题
---

## WCN-619：笔试：实现元素库的 INP 采样与归因打点器（事件延迟采集 + 归因到组件）

**答**：
- 需求：实现 INPTracker，监听 pointerdown/keydown 计算事件处理到下一帧渲染的延迟，归因到触发的 WC 标签，超阈值上报。
- 思路：用事件时间戳记录 startTime，requestAnimationFrame 两帧后算 duration；取 P75 作为 INP；用 event.composedPath() 找到最近的自定义元素做归因。
- 边界：只统计用户交互事件；防止同一次交互重复计时；采样率控制数据量。

```javascript
class INPTracker {
  constructor(threshold = 200, sample = 0.1) {
    this.samples = []; this.seen = new WeakSet();
    this.threshold = threshold; this.sample = sample;
  }
  start() {
    ['pointerdown', 'keydown'].forEach(type =>
      document.addEventListener(type, e => this.onEvent(e), true));
  }
  onEvent(e) {
    if (this.seen.has(e)) return;             // 同一事件不重复计时
    if (Math.random() > this.sample) return;   // 采样率控制数据量
    this.seen.add(e);
    const target = this.closestWC(e);
    const t = e.timeStamp;                     // 与 performance.now() 同一时基
    // 页面不可见时 rAF 不触发，用定时器兜底，避免样本永久悬挂
    const nextFrame = fn => (document.hidden ? setTimeout(fn, 0) : requestAnimationFrame(fn));
    nextFrame(() => nextFrame(() => {
      const d = performance.now() - t;
      this.samples.push({ d, wc: target });
      if (d > this.threshold) this.report(target, d);
    }));
  }
  closestWC(e) {
    return e.composedPath().find(n => n.nodeName?.includes('-'))?.nodeName || 'unknown';
  }
  p75() {                                     // INP 取 P75
    if (!this.samples.length) return 0;
    const arr = this.samples.map(s => s.d).sort((a, b) => a - b);
    return arr[Math.min(arr.length - 1, Math.ceil(arr.length * 0.75) - 1)];
  }
  report(wc, d) { console.warn('[INP]', wc, d.toFixed(1), 'ms'); }
}
new INPTracker().start();
```

**评分点**：
- 用 composedPath 穿透 Shadow DOM 归因到自定义元素。
- 双 rAF 计算到下一帧的真实交互延迟（而非仅同步耗时）。
- 采样率 + 防重复计时，避免数据爆炸与统计失真。
- 超阈值上报带组件标签，可直接定位责任组件。

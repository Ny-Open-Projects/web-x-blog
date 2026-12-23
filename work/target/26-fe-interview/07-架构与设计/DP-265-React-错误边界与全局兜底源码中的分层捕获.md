---
title: [DP-265] 源码识别：错误捕获分层源码（边界/全局/上报）？
date: 2026-11-19
categories: [设计模式]
tags: [前端面试, 面试题, 21]
type: 面试题
---

## DP-265：源码识别：错误捕获分层源码（边界/全局/上报）？
**答**：
- 分层职责链：组件层 ErrorBoundary（渲染错误）→ 全局 window.onerror/unhandledrejection（兜底异步）→ 顶层上报管道——每层处理自己管辖的错误，未处理逐层上抛。
- 观察者：三路错误源都汇入统一 emitter，归因（是否 React 渲染错误/资源错误/接口错误）后进 DP-264 管线。
- 状态机：错误处理状态（捕获 → 归因 → 降级决策 → 上报），降级决策是策略（重试/隐藏模块/整页兜底）。
- 识别要点：能说清"onerror 收不到 promise rejection（后者要 unhandledrejection）"与跨域脚本 error 的 Script error. 问题（crossorigin + CORS 头）。

```javascript
// 补桩：错误总线（修前 Emitter 未定义）
class Emitter {
  constructor() { this.m = new Map(); }
  on(t, fn) { (this.m.get(t) ?? this.m.set(t, []).get(t)).push(fn); }
  emit(t, d) { for (const fn of this.m.get(t) ?? []) fn({ type: t, ...d }); }
}
const classify = (type, err) => ({ type, err });
const pipeline = [(d) => d];
const errorBus = new Emitter();
const HTMLElement = class {};
const window = { addEventListener: (e, fn) => { window[e] = fn; } };
window.addEventListener('error', e => {
  if (e.target instanceof HTMLElement) return errorBus.emit('resource', e.target.src ?? e.target.href);
  errorBus.emit('runtime', { msg: e.message, stack: e.error?.stack, lineno: e.lineno });
});
window.addEventListener('unhandledrejection', e => errorBus.emit('promise', { reason: String(e.reason) }));
errorBus.on('*', ({ type, ...err }) => {
  const classified = classify(type, err);
  pipeline.reduce((d, stage) => stage(d), classified);
});
```

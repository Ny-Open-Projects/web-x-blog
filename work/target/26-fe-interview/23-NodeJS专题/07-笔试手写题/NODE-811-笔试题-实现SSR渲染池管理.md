---
title: [NODE-811] 笔试题——实现 SSR 渲染池（isolate 复用 + 排队）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-811：手写渲染池

**需求与边界**：
- 需求：渲染 isolate 池（NODE-711）——① isolate 复用（V8 context 重置——不重建实例）；② 池满排队（渲染并发上限——NODE-639 池语义）；③ 渲染超时隔离（卡死 isolate 销毁重建——NODE-724 worker 超时同构）；④ 内存监控（isolate 内存上限——泄漏哨兵 NODE-672）。
- 边界：① 重置与新建的权衡（重置快但残留风险——模块级状态泄漏；新建干净但慢——按内存压力选择）；② 排队超时快速失败（NODE-639）；③ 渲染池水位遥测（NODE-726）。

**答**：
```javascript
class RenderPool {
  constructor({ size = 4, acquireTimeout = 1000, renderTimeout = 200 } = {}) {
    this.acquireTimeout = acquireTimeout; this.renderTimeout = renderTimeout;
    this.idle = Array.from({ length: size }, () => ({ iso: createIsolate(), renders: 0, failed: false }));
    this.waiters = [];                                  // 池满排队（NODE-639 池语义）
    this.active = 0;                                    // 水位遥测（NODE-726）
  }
  acquire() {                                           // 有空闲 isolate 就拿；没有就排队，超过 acquireTimeout 快速失败
    if (this.idle.length) return Promise.resolve(this.idle.pop());
    return new Promise((resolve, reject) => {
      const w = { resolve, reject, timer: setTimeout(() => {
        this.waiters.splice(this.waiters.indexOf(w), 1);
        reject(new Error('POOL_BUSY'));                 // 排队超时快速失败（NODE-639）
      }, this.acquireTimeout) };
      this.waiters.push(w);
    });
  }
  release(slot) {
    const w = this.waiters.shift();
    if (w) { clearTimeout(w.timer); w.resolve(slot); } else this.idle.push(slot);
  }
  recycle(slot, { fresh = false } = {}) {               // 重置快但可能残留模块级状态；渲染出错或内存吃紧时新建干净的 isolate
    if (!fresh && typeof slot.iso.reset === 'function' && slot.iso.memoryUsed < 300e6) slot.iso.reset();
    else { slot.iso.dispose?.(); slot.iso = createIsolate(); }
    slot.renders = 0; slot.failed = false;
  }
  gauge() { return { idle: this.idle.length, active: this.active, waiting: this.waiters.length }; }
  async render(fn) {
    const slot = await this.acquire();                 // 排队
    this.active++;
    try {
      const result = await withTimeout(fn(slot.iso), this.renderTimeout);   // 渲染预算（NODE-756）
      slot.renders++;
      if (slot.iso.memoryUsed > 500e6 || slot.renders > 1000) this.recycle(slot);   // 内存/次数阈值（泄漏防御——NODE-672）
      return result;
    } catch (e) { this.recycle(slot, { fresh: true }); throw e; }   // 超时/异常 isolate 重建（状态可能损坏——NODE-724 同构）
    finally { this.active--; this.release(slot); }
  }
}
```

**评分点**:
- isolate 复用 + 池满快速失败（NODE-639 池语义）。
- 超时/异常 isolate 销毁重建（状态损坏防御——NODE-724 同构）。
- 内存与次数阈值双触发回收（NODE-672 泄漏哨兵）。
- 水位遥测（NODE-726 联动）。

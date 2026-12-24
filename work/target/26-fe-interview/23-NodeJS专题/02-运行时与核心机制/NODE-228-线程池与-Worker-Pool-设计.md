---
title: [NODE-228] 线程池与 Worker Pool 设计？
date: 2026-11-19
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-228：线程池与 Worker Pool 设计？
**答**：
- 池化必要性：Worker 创建成本高（新 V8 实例 ~几十 ms）——池化复用（piscina 的设计思想）。
- 池大小：CPU 密集 = 核数（或 -1）；I/O 混合可略超；过大会调度抖动+内存乘倍。
- 池要素：任务队列（FIFO+优先级）、并发上限、超时回收（僵尸 worker 强杀）、忙时拒绝/排队策略。
- 实现：piscina 开箱即用；手写要点是"任务 Promise 化 + result 关联（id 映射）+ 错误传播"。

```javascript
import Piscina from 'piscina';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
const pool = new Piscina({
  filename: './workers/image-worker.js',
  maxThreads: Math.min(os.cpus().length, 8),
  maxQueue: 1000,                              // 池要素：队列上限（拒绝策略）
  idleTimeout: 30000,
});
async function resize(buf) {
  return pool.run({ buf }, { transferList: [buf.buffer], signal: AbortSignal.timeout(10_000) });   // transferList：ArrayBuffer 转移而非克隆
}
// 手写池核心（简化）：任务 Promise 化 + result 关联（id 映射）+ 错误传播
class WorkerPool {
  #idle = []; #queue = []; #busy = new Map();
  constructor(max = os.cpus().length) { this.max = max; }
  #spawn() {
    const w = new Worker('./worker.js');
    w.on('message', (m) => {                        // 每个 worker 只挂一次监听，按 id 找回任务
      const task = this.#busy.get(m.id);
      if (!task) return;
      this.#busy.delete(m.id); this.#release(w); task.res(m.result);
    });
    w.on('error', (err) => {                        // worker 崩溃：它手上的任务全部失败
      for (const [id, task] of this.#busy) if (task.w === w) { this.#busy.delete(id); task.rej(err); }
    });
    return w;
  }
  acquire(task) {
    const w = this.#idle.pop() ?? this.#spawn();
    return new Promise((res, rej) => {
      w.postMessage({ id: task.id, data: task.data });
      this.#busy.set(task.id, { w, res, rej });
    });
  }
  #release(w) { if (this.#idle.length < this.max) this.#idle.push(w); else w.terminate(); }
}
```

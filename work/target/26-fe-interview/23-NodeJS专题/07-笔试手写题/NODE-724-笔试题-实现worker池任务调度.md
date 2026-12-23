---
title: [NODE-724] 笔试题——实现 worker 任务池（调度 + 超时 + 池化复用）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-724：手写 worker 池

**需求与边界**：
- 需求：worker_threads 池（NODE-634）——① 固定 worker 复用（每任务 postMessage——不新建）；② 任务超时（超时 kill 该 worker + 重建——卡死任务不影响池）；③ 队列（池满排队——上限后拒绝）；④ 优雅关闭（排空任务后 terminate）。

**答**：
```javascript
import { Worker } from 'worker_threads';
class WorkerPool {
  constructor({ size = 4, taskTimeout = 10_000 } = {}) {
    this.size = size; this.timeout = taskTimeout;
    this.idle = []; this.queue = []; this.workers = new Set();
    this.inflight = 0; this.waiters = [];              // 在途任务数（排队 + 执行中）与 drain 的等待者
    for (let i = 0; i < size; i++) this.spawn();       // 固定数量的 worker，建池时就起好
  }
  run(task) {
    return new Promise((resolve, reject) => {
      const item = { task, resolve, reject };
      this.inflight++;
      const w = this.idle.pop();
      if (w) this.exec(w, item);
      else if (this.queue.length < 1000) this.queue.push(item);   // 池满排队
      else { this.inflight--; reject(new Error('POOL_FULL')); }   // 队列上限（NODE-641 快速失败）
    });
  }
  exec(worker, item) {
    const timer = setTimeout(() => {                   // 超时：kill + 重建（卡死隔离）
      worker.removeAllListeners('message');
      worker.item = null;
      worker.terminate();
      item.reject(new Error('TASK_TIMEOUT'));
      this.spawn();                                    // 替换死 worker
      this.done(null);                                 // 接着跑排队任务
    }, this.timeout);
    worker.item = item;
    worker.once('message', (result) => {
      clearTimeout(timer); worker.item = null;
      item.resolve(result);
      this.done(worker);
    });
    worker.postMessage(item.task);
  }
  done(worker) {                                       // 一个任务结束：活着的 worker 回空闲栈，接着取排队任务
    if (worker) this.idle.push(worker);
    this.inflight--;
    if (!this.inflight) for (const r of this.waiters.splice(0)) r();
    this.next();
  }
  next() {
    const w = this.idle.pop();
    if (!w) return;
    const item = this.queue.shift();
    if (item) this.exec(w, item);
    else this.idle.push(w);                            // 没有排队任务：放回
  }
  spawn() {
    const w = new Worker('./task.js');
    this.workers.add(w); this.idle.push(w);
    w.on('error', (err) => {                           // worker 脚本抛错：在途任务失败，worker 重建
      this.workers.delete(w);
      const i = this.idle.indexOf(w);
      if (i >= 0) this.idle.splice(i, 1);
      const pending = w.item;
      if (pending) { w.item = null; pending.reject(err); }
      this.spawn();                                    // 替换死 worker
      if (pending) this.done(null);                    // 接着跑排队任务
    });
    w.on('exit', () => this.workers.delete(w));        // 退出后不再计入池
    return w;
  }
  async drain() {                                      // 优雅关闭（NODE-638）：排空排队与在途任务，再 terminate
    while (this.inflight > 0) await new Promise((r) => this.waiters.push(r));
    await Promise.all([...this.workers].map((w) => w.terminate()));
  }
}
```

**评分点**:
- 复用池化（idle 栈 pop——不新建 worker）。
- 超时 kill + 重建（卡死任务隔离——NODE-634）。
- 队列上限快速失败（NODE-639 池耗尽策略）。
- 优雅关闭 drain（NODE-638 语义）。

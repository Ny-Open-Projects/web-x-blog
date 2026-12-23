---
title: [NODE-230] worker_threads 的异常与生命周期管理？
date: 2026-11-19
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-230：worker_threads 的异常与生命周期管理？
**答**：
- 错误路径四类：worker 崩溃（error/uncaughtException）、消息处理抛错（主线程 promise reject）、worker 主动 exit（非 0）、超时无响应（僵尸）。
- 处理策略：错误 message 透传到任务 promise；非 0 exit 自动重建池成员；超时 terminate + 标记任务失败（terminate 是暴力杀，可能丢消息——最后手段）。
- 优雅关闭：SIGTERM 时主线程发关闭信号 → worker 完成在途任务 → exit；超时强杀兜底。
- 观测：worker 生命周期事件（online/exit）进指标（池活跃数/队列长度）。

```javascript
import { Worker } from 'node:worker_threads';

class TimeoutError extends Error {
  constructor(ms) { super(`task timeout after ${ms}ms`); this.name = 'TimeoutError'; }
}

class Pool {
  #idle = []; #busy = new Map(); #closing = false;
  constructor(size = 4) { for (let i = 0; i < size; i++) this.#spawn(); }
  #spawn() {                                     // 起一个池成员：就绪后进空闲队列
    const w = new Worker('./worker.js');
    w.on('online', () => this.#release(w));
    w.on('message', (m) => {                     // result 关联：按 id 找回任务
      const task = this.#busy.get(m.id);
      if (!task) return;
      clearTimeout(task.timer); this.#busy.delete(m.id); task.res(m.result);
      this.#release(w);
    });
    w.on('error', (e) => this.#failAll(w, e));   // 崩溃 → 该 worker 全部任务失败
    w.on('exit', (code) => { if (code !== 0) this.#respawn(); });   // 非 0 退出：自动重建池成员
    return w;
  }
  #release(w) {                                  // 手头没任务的 worker 才回空闲队列
    if (this.#closing) return w.terminate();
    const idle = ![...this.#busy.values()].some((t) => t.w === w);
    if (idle && !this.#idle.includes(w)) this.#idle.push(w);
  }
  #failAll(w, err) {
    this.#idle = this.#idle.filter((x) => x !== w);
    for (const [id, task] of this.#busy)
      if (task.w === w) { clearTimeout(task.timer); task.rej(err); this.#busy.delete(id); }
  }
  #respawn() { if (!this.#closing) this.#spawn(); }
  run(task, { timeout = 30000 } = {}) {
    if (this.#closing) return Promise.reject(new Error('pool is closing'));
    return new Promise((res, rej) => {
      const w = this.#idle.pop() ?? this.#spawn();
      const timer = setTimeout(() => {           // 僵尸：超时强杀（最后手段，可能丢消息）
        this.#busy.delete(task.id); w.terminate(); rej(new TimeoutError(timeout));
      }, timeout);
      this.#busy.set(task.id, { w, res, rej, timer });
      w.postMessage({ id: task.id, data: task.data });
    });
  }
  async shutdown({ timeout = 5000 } = {}) {      // 优雅关闭
    this.#closing = true;
    for (const w of this.#idle) w.postMessage({ type: 'shutdown' });   // 先发关闭信号：worker 收到后自行 exit
    await Promise.race([this.#drain(), new Promise((r) => setTimeout(r, timeout))]);
    for (const w of [...this.#idle, ...this.#busy.values().map((t) => t.w)]) w.terminate();   // 超时强杀兜底
  }
  async #drain() {                               // 等在途任务全部完成
    while (this.#busy.size) await new Promise((r) => setTimeout(r, 50));
  }
}
```

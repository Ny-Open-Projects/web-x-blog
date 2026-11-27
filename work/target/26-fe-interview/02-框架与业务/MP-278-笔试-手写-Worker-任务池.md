---
title: [MP-278] 笔试：手写小程序 Worker 任务池（复用 + 超时 + 队列）
date: 2026-11-19
categories: [小程序]
tags: [前端面试, 笔试题, 19]
type: 笔试题
---

## MP-278：笔试：手写 Worker 任务池
**答**：实现 WorkerPool（单 Worker + 任务队列）：submit(taskFn 描述, data) 返回 Promise；任务排队串行复用同一 Worker；单任务超时（10s）reject 并销毁重建 Worker；页面卸载 terminateAll。（注：微信限制同一时间最多只能存在 1 个 Worker，再次创建前必须 terminate 旧的，因此无法做多 Worker 池。）

```javascript
class WorkerPool {
  constructor() {
    this.worker = null; this.queue = []; this.busy = null
  }
  _ensure() {
    if (!this.worker) {
      this.worker = wx.createWorker('workers/main.js')
      this.worker.onMessage((msg) => this._done(msg))
    }
  }
  submit(data, timeout = 10000) {
    this._ensure()
    return new Promise((resolve, reject) => {
      this.queue.push({ data, resolve, reject, timeout })
      this._pump()
    })
  }
  _pump() {
    if (this.busy || !this.queue.length) return
    const task = this.queue.shift()
    this.busy = task
    task.timer = setTimeout(() => {
      this.worker.terminate(); this.worker = null; this.busy = null
      task.reject(new Error('worker timeout')); this._pump()
    }, task.timeout)
    this.worker.postMessage(task.data)
  }
  _done(msg) {
    const task = this.busy
    if (!task) return
    clearTimeout(task.timer); this.busy = null
    task.resolve(msg); this._pump()
  }
  terminateAll() {
    this.worker?.terminate(); this.worker = null; this.busy = null
    this.queue.forEach(t => t.reject(new Error('pool disposed'))); this.queue = []
  }
}
```
**评分点**：
- 单 Worker 复用（微信同一时间仅允许 1 个 Worker，创建昂贵，用队列串行消化任务）。
- 超时销毁重建 worker（卡死任务不阻塞队列）。
- 队列排队 + dispose 清理（防页面泄漏）。
- onMessage 与任务的配对（简化为单任务模式，能说出多任务需 msgId 配对加分）。

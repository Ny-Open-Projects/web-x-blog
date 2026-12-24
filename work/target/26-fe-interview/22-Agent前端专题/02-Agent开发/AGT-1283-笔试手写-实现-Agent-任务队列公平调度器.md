---
title: [1283] 笔试手写：实现 Agent 任务队列公平调度器
date: 2026-11-22
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## 1283：笔试手写：实现 Agent 任务队列公平调度器

**答**：实现 fairScheduler()：多会话任务队列。enqueue(sessionId, task)；每轮调度在「任务数最多的会话」优先取任务（长会话公平），同数时 FIFO；任务执行返回 Promise，未完成的会话下轮继续。输出 schedule(all, exec) 执行顺序数组（exec 负责真正执行任务、返回 Promise）。同会话任务保持原序（会话内串行）。

```js
function fairScheduler() {
  const queues = new Map();
  const enqueue = (sessionId, task) => {
    if (!queues.has(sessionId)) queues.set(sessionId, []);
    queues.get(sessionId).push(task);
  };
  return {
    enqueue,
    // all: 本轮要调度的全部任务 [{ sessionId, task }]，为空则只调度已 enqueue 的任务
    // exec: 真正执行任务的函数（返回 Promise）
    // 返回执行顺序数组 [{ sessionId, task, result }]：
    //   会话内串行（同一会话上一个未完成就不取下一个）、跨会话并行、
    //   每轮优先起「任务数最多」的会话（长会话公平），未完成的会话留到下一轮继续
    async schedule(all = [], exec) {
      for (const { sessionId, task } of all) enqueue(sessionId, task);
      const order = [];
      const running = new Map();                       // sessionId -> 执行中的 Promise
      const execFn = typeof exec === 'function' ? exec : (t) => (typeof t === 'function' ? t() : t);

      while (true) {
        // 本轮：按队列长度从长到短，为每个「空闲会话」各起一个任务
        const idle = [...queues.entries()]
          .filter(([sid, q]) => q.length && !running.has(sid))
          .sort((a, b) => b[1].length - a[1].length);  // 长的优先；平局保持 Map 插入序（FIFO）
        let started = 0;
        for (const [sid, q] of idle) {
          const task = q.shift();
          const slot = order.push({ sessionId: sid, task }) - 1;
          const p = Promise.resolve()
            .then(() => execFn(task))
            .then(v => { order[slot].result = v; })
            .catch(e => { order[slot].error = e; })     // 单个任务失败不拖垮整轮
            .finally(() => running.delete(sid));
          running.set(sid, p);
          started++;
        }
        if (started) continue;                         // 还能起任务就继续补位（并发拉满）
        if (!running.size) break;                      // 没有待调度也没有在跑 → 结束
        await Promise.race([...running.values()]);     // 等任一会话腾出槽位
      }
      return order;
    },
  };
}
```

**评分点**：
- 按会话队列长度取下一任务（多会话公平性核心）
- Map 迭代序保证平局 FIFO（插入序稳定）
- 同会话 shift 保持会话内串行
- 能讨论：公平策略与优先级/SLA 的冲突（公平 vs 重要先行的权衡）

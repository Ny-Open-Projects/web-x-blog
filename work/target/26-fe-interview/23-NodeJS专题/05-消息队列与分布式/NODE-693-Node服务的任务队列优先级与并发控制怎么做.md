---
title: [NODE-693] 任务队列的优先级与并发控制怎么做？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 面试题, Node.js与BFF]
type: 面试题
---

## NODE-693：队列优先级怎么做？
**答**：
- 优先级队列：多队列分级（critical/high/low——消费者按优先级拉取）； starvation 防御（低优先级保底配额——高优先级持续时 low 至少 10% 产能）。
- 并发控制：消费者并发上限（下游保护——NODE-643 池隔离联动）、全局并发配额（跨队列总并发）。
- 任务抢占：高优先级插队（低优先级任务让位——可中断任务才可抢占，NODE-628 任务抢占）；抢占粒度（任务级非线程级——协作式）。
- 延迟任务：延迟队列（定时执行——MQ 延迟消息/Redis ZSET 轮询）。
- 追问钩子：为什么优先级队列要配「低优先级保底配额」——严格优先级下高优先级持续时 low 饿死（永远轮不到——报表/清理任务无限延迟）；保底配额（每 10 个 high 消费 1 个 low）让低优先级「慢但不死」——优先级的公平性兜底。

```javascript
// bullmq 优先级 + 保底：高、低两个队列各一个 worker；low 平时暂停，靠 high 让出的配额跑
const { Worker } = require('bullmq');

function startWorkers(processTask, connection) {
  const highWorker = new Worker('tasks-high', processTask, { connection, concurrency: 10 });
  const lowWorker = new Worker('tasks-low', processTask, { connection, concurrency: 1 });
  lowWorker.pause();   // 平时暂停

  let highRun = 0;
  highWorker.on('completed', () => {
    // 保底配额：high 每完成 10 个放行 1 个 low，高优先级持续涌入时 low 也不会饿死
    if (++highRun % 10 !== 0) return;
    lowWorker.once('active', () => lowWorker.pause());   // 取到 1 个任务就重新暂停
    lowWorker.resume();
  });
}

// 延迟队列（ZSET 轮询）：score 存到期时间
async function schedule(taskId, delayMs) {
  await redis.zadd('delayed', Date.now() + delayMs, taskId);
}
// 「取出到期任务 + 移除」用 Lua 做成原子操作：多实例轮询不会重复派发同一个任务
const POP_DUE = `local due = redis.call('ZRANGEBYSCORE', KEYS[1], 0, ARGV[1], 'LIMIT', 0, 100)
if #due > 0 then redis.call('ZREM', KEYS[1], unpack(due)) end
return due`;
function startDelayedPoller() {
  cron('*/1s', async () => {
    const due = await redis.eval(POP_DUE, 1, 'delayed', Date.now());
    for (const taskId of due) await dispatch(taskId);
  });
}
```

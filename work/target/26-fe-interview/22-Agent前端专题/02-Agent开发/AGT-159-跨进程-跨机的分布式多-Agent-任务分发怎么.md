---
title: [AGT-159] 跨进程/跨机的分布式多 Agent 任务分发怎么实现？
date: 2026-11-17
categories: [Agent开发]
tags: [前端面试, 面试题, 14]
type: 面试题
---

## AGT-159：跨进程/跨机的分布式多 Agent 任务分发怎么实现？
**答**：
- 架构组件：任务队列（Redis Stream/消息队列）承载任务单、worker 池按能力注册（谁擅长什么、并发上限）、结果回传（reply queue 或共享存储）+ 心跳与租约防「僵尸 worker 占任务」。
- 可见性超时是关键：worker 领任务即获租约，超时未 ack 任务自动重新入队（配合幂等键防重复执行）——单机内存队列做不到这一点。
- 任务亲和性：同一会话的多步任务尽量路由到同一 worker（利用其上下文缓存），无亲和需求才纯负载均衡；用会话哈希做一致性路由——落地为「会话→worker」映射表，首次领用时固定，之后该会话的任务定向投到该 worker 的专属队列。
- 前端视角：分布式下的进度流要经中心事件总线（Redis Pub/Sub → SSE 网关）汇聚，任何 worker 的事件都能推到对的用户连接。

```typescript
// 基于 Redis Stream 的分布式 Agent 任务分发
import Redis from 'ioredis';
const redis = new Redis(process.env.REDIS_URL);
const GROUP = 'workers', LEASE_MS = 30_000, HEARTBEAT_MS = 10_000;   // 租约 30s；心跳 10s 刷新 aliveAt
const WORKER_LIMITS = new Map<string, number>();               // workerId -> 并发上限
const streamOf = (cap: string) => `agent:tasks:${cap}`;         // 每种能力一个共享队列
const workerStream = (cap: string, workerId: string) => `${streamOf(cap)}:w:${workerId}`;  // 亲和专属队列：会话已固定到某 worker 时定向投递

export async function registerWorker(workerId: string, caps: string[], concurrency = 3) {
  for (const cap of caps) { // 只在自己擅长能力的队列上幂等建组
    for (const stream of [streamOf(cap), workerStream(cap, workerId)]) {
      await redis.xgroup('CREATE', stream, GROUP, '0', 'MKSTREAM').catch(() => {});
    }
  }
  WORKER_LIMITS.set(workerId, concurrency);                    // 并发上限真正生效
  await redis.hset('agent:workers', workerId, JSON.stringify({ caps, concurrency, aliveAt: Date.now() }));
  // 心跳：周期刷新 aliveAt，供调度侧识别僵尸 worker
  const timer = setInterval(() => {
    redis.hset('agent:workers', workerId, JSON.stringify({ caps, concurrency, aliveAt: Date.now() })).catch(() => {});
  }, HEARTBEAT_MS);
  timer.unref?.();
  return () => { clearInterval(timer); WORKER_LIMITS.delete(workerId); };   // 注销函数
}

export async function dispatchTask(task: { id: string; cap: string; payload: unknown; idempotencyKey: string; sessionId?: string }) {
  // 任务亲和性：会话已固定到某个 worker 时，定向投到该 worker 的专属队列（复用其上下文缓存）；
  // 尚未固定的会话先进共享能力队列，由领到任务的 worker 认领并固定
  const owner = task.sessionId ? await redis.hget('agent:session-owner', task.sessionId) : null;
  const stream = owner ? workerStream(task.cap, owner) : streamOf(task.cap);
  await redis.xadd(stream, '*', 'task', JSON.stringify(task)); // 进对应能力的队列
}

// 领走即记租约持有者；成功回传结果并 ack，失败重新入队。幂等键去重由执行层保证
async function runTask(stream: string, workerId: string, handle: (t: any) => Promise<unknown>, msgId: string, fields: string[]) {
  const task = JSON.parse(fields[fields.indexOf('task') + 1]);
  // 首次领到某会话的任务时固定归属（会话哈希一致性路由的落地形式）：
  // 之后该会话的多步任务都会被定向投到本 worker
  if (task.sessionId && !(await redis.hget('agent:session-owner', task.sessionId))) {
    await redis.hset('agent:session-owner', task.sessionId, workerId);
  }
  await redis.hset(`agent:lease:${task.id}`, workerId, Date.now());
  try {
    const result = await handle(task);
    await redis.xadd(`agent:results:${task.id}`, '*', 'result', JSON.stringify(result));
  } catch (e) {
    // 失败重入队：重试次数写进任务单，执行层才看得到（可据此设上限 / 转死信）
    await redis.xadd(stream, '*', 'task', JSON.stringify({ ...task, retry: (task.retry ?? 0) + 1 }));
  }
  await redis.xack(stream, GROUP, msgId);
}

export async function workerLoop(workerId: string, myCaps: string[], handle: (t: any) => Promise<unknown>) {
  // 共享能力队列 + 本 worker 的亲和专属队列
  const streams = myCaps.flatMap(cap => [streamOf(cap), workerStream(cap, workerId)]);
  const limit = Math.max(1, WORKER_LIMITS.get(workerId) ?? 1);   // 并发上限（注册时声明）
  while (true) {
    for (const stream of streams) {
      // 可见性超时：别的 worker 领走后超过租约仍没 ack（崩溃 / 卡死）的任务，认领过来重跑
      let cursor = '0-0';
      do {
        // Redis 7 起返回 [游标, [[id, 字段...]], 已删除 id]；7 之前条目是 [id, 空闲毫秒, 字段...]
        const [next, entries] = await redis.xautoclaim(stream, GROUP, workerId, LEASE_MS, cursor, 'COUNT', 10);
        await poolRun(entries.map((entry: any[]) => () => runTask(stream, workerId, handle, entry[0], entry[entry.length - 1])), limit);
        cursor = next;
      } while (cursor !== '0-0');
    }
    // 能力不匹配的任务不会进本 worker 的队列，不存在「领了再 ack 放行」把任务丢掉的问题
    const msgs = await redis.xreadgroup('GROUP', GROUP, workerId, 'COUNT', 3, 'BLOCK', 5000,
      'STREAMS', ...streams.flatMap((s) => [s, '>']));
    const batch: Array<() => Promise<void>> = [];
    for (const [stream, entries] of msgs ?? [])
      for (const [msgId, fields] of entries) batch.push(() => runTask(stream, workerId, handle, msgId, fields));
    await poolRun(batch, limit);                              // 受并发上限约束
  }
}

// 固定大小的并发池：同一时刻最多 limit 个任务在跑
async function poolRun(tasks: Array<() => Promise<void>>, limit: number) {
  let i = 0;
  const runners = Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (i < tasks.length) {
      const idx = i++;
      await tasks[idx]();
    }
  });
  await Promise.all(runners);
}

// 事件汇聚：任一 worker 的进度经 Pub/Sub 推给对应会话的 SSE 连接
export function subscribeProgress(sessionId: string, cb: (e: unknown) => void) {
  const sub = redis.duplicate();
  sub.subscribe(`progress:${sessionId}`);
  sub.on('message', (_, m) => cb(JSON.parse(m)));
  return () => sub.disconnect();
}
```

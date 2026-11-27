---
title: [NODE-074] 设计一个定时任务系统（分布式 cron 与防重复执行）？
date: 2026-11-17
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-074：设计一个定时任务系统（分布式 cron 与防重复执行）？
**答**：
- 多实例部署时 `setInterval`/`node-cron` 会在每个实例都触发——必须**分布式互斥**。三层方案：① **Redis 分布式锁**（`SET NX EX`，NODE-041 的 withLock，简单可靠）；② BullMQ 的 **Repeatable Jobs**（任务入 Redis 队列，worker 抢占消费，天然不重复 + 失败重试 + 延迟队列）；③ 独立调度中心（xxl-job/Quartz 集群）。
- 设计要点：任务幂等（抢不到锁直接跳过，业务侧也用状态机防重）、错过触发（misfire）补跑策略、超时强制释放锁（看门狗续期）、任务执行日志与告警。
- 面试口径：先答"为什么不能裸跑 node-cron"，再给锁方案与队列方案的取舍（轻量用锁，重任务用队列）。

```javascript
const { Queue, Worker } = require('bullmq');
const cronParser = require('cron-parser');

// 方案一：BullMQ Repeatable Job（推荐）
const schedulerQueue = new Queue('scheduler', { connection: redisOpts });

async function registerCron(name, cron, payload) {
  // upsert：幂等注册调度器，重启/多实例不重复（BullMQ v5 API，每轮触发自动生成带时间戳的 jobId，不会被去重）
  await schedulerQueue.upsertJobScheduler(name, { pattern: cron, tz: 'Asia/Shanghai' }, { name, data: payload });
}
await registerCron('daily-report', '0 2 * * *', { type: 'report' });
await registerCron('clean-expired', '*/10 * * * *', { type: 'clean' });

new Worker('scheduler', async (job) => {
  // 注意：BullMQ 不做跨迭代互斥——repeatable job 每个触发点都会生成新 job，上一轮还在 active 时下一轮照样入队执行，防重叠需业务唯一键或分布式锁
  console.log(`执行 ${job.name}`, job.data);
  if (job.name === 'daily-report') await sendDailyReport();
  if (job.name === 'clean-expired') await cleanExpiredTokens();
}, { connection: redisOpts, concurrency: 5, lockDuration: 60000 });

// 方案二：Redis 锁互斥（轻量场景，node-cron + 锁）
const cron = require('node-cron');
cron.schedule('0 2 * * *', async () => {
  const lockKey = 'cron:daily-report:' + new Date().toISOString().slice(0, 10); // 每天一个锁
  const token = crypto.randomUUID();
  const ok = await redis.set(lockKey, token, 'EX', 3600, 'NX');   // 拿锁才执行，1h 自动释放
  if (!ok) return console.log('其他实例已在执行，跳过');
  try {
    await sendDailyReport();
  } catch (err) {
    await redis.del(lockKey);   // 失败释放锁，允许重试
    throw err;
  }
});
```

## 追问（补充）

**追问**：

1. 锁 TTL 到了但任务还没跑完，另一实例抢到锁重复执行怎么办 → 看门狗每 TTL/3 续期一次，业务侧再用 job_run 表的 (jobId, fireTime) 唯一键兜底，双保险才敢叫防重复。
2. 服务停机错过了凌晨 3 点的任务，恢复后补不补跑 → 按业务分级：对账类补跑最近一次且只补一次，通知类直接跳过，补跑窗口写死在配置里，避免停机 6 小时后一次补出上千个任务。
3. 上千个任务同一分钟触发怎么避免把 DB 打穿 → 触发器只负责投递入队并加 0 到 60s 随机抖动，worker 并发池固定、按优先级分队列，DB 侧再靠单条更新而不是全表扫描。

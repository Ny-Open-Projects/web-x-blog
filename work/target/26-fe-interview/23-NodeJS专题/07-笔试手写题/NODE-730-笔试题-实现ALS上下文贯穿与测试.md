---
title: [NODE-730] 笔试题——实现 ALS 上下文贯穿（含 worker/回调队列边界）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-730：手写 ALS 贯穿

**需求与边界**：
- 需求：请求上下文（traceId/tenant/gray）ALS 贯穿（NODE-645）——① 中间件注入；② 深层取用（零参数传播）；③ 边界处理——worker_threads 手动传递（ALS 不跨 worker）、MQ 消费手动重建（消息头 → 新 ALS 域）、定时任务（无请求上下文——系统上下文）。
- 边界：① ALS 存储不可变（改字段用 run 新域——防跨请求污染）；② 上下文丢失检测（深层取不到 store 时告警——链断裂哨兵）；③ 测试（ALS 在 async 链的正确传播用例）。

**答**：
```javascript
import { AsyncLocalStorage } from 'async_hooks';
export const ctx = new AsyncLocalStorage();
// 中间件注入：请求头 → 上下文（之后深层零参数取用）
function installRequestContext(app) {
  app.use((req, res, next) => {
    ctx.run({ traceId: req.headers['traceparent'], tenant: req.headers['x-tenant'],
      gray: req.headers['x-gray-bucket'] }, next);
  });
}
// 深层零参数取用
function anyDeep() { return ctx.getStore()?.traceId; }   // ALS 自动传播
// 边界 1：worker 手动传递（ALS 不跨线程）
function postTask(worker, task) {                      // 发送端：把当前上下文一起带过去
  worker.postMessage({ task, ctx: ctx.getStore() });   // 序列化传递
}
function handleWorkerMessage(worker, handle) {         // 接收端：worker_threads 的 message 事件值就是载荷本身，没有 .data 一层
  worker.on('message', (m) => ctx.run(m.ctx, () => handle(m)));
}
// 边界 2：MQ 消费重建（消息头 → 新域）
function onMessage(consumer, handle) {
  consumer.on('message', (m) => ctx.run({ traceId: m.headers.traceparent }, () => handle(m)));
}
// 边界 3：定时任务（无请求上下文——系统上下文）：在请求里起的定时器会继承那次请求的 store，要显式换回系统域
function withSystemContext(fn) {
  return ctx.run({ traceId: crypto.randomUUID(), tenant: 'system' }, fn);
}
// 丢失检测（哨兵）
function getCtx() {
  const s = ctx.getStore();
  if (!s) report({ type: 'CTX_LOST', stack: captureStack() });   // 链断裂哨兵
  return s;
}
// 测试：async 链上的传播用例（评分点要求的测试意识）
// 断言三点：① 请求域内深层能取到 traceId ② await 之后仍在同一域 ③ 两个并发请求互不串号
async function testContextPropagation() {
  const seen = [];
  await Promise.all([
    ctx.run({ traceId: 'A' }, async () => {
      await new Promise(r => setImmediate(r));            // 跨 await 仍在同一域
      seen.push(anyDeep());
    }),
    ctx.run({ traceId: 'B' }, async () => {
      await new Promise(r => setImmediate(r));
      seen.push(anyDeep());
    }),
  ]);
  assert.deepEqual(seen.sort(), ['A', 'B']);            // 并发不串号
  await ctx.run({ traceId: 'C' }, async () => {
    assert.equal(anyDeep(), 'C');
    await Promise.resolve();
    assert.equal(anyDeep(), 'C');                       // await 后不丢域
  });
  assert.equal(anyDeep(), undefined);                   // 域外取不到（丢失哨兵覆盖）
}
```

**评分点**:
- ALS 三边界显式处理（worker/MQ/定时——NODE-645 的工程化闭环）。
- 不可变语义（run 新域——跨请求污染防御）。
- 上下文丢失哨兵（深层取不到告警——链断裂可检测）。
- 测试意识（async 链传播用例）。

---
title: [NODE-870] 笔试题——实现订单超时关闭与库存回流（延迟任务）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-870：手写超时关闭

**需求与边界**：
- 需求：订单超时（SCN-862）——① 延迟关闭任务（15 分钟——延迟队列 NODE-693）；② 幂等关闭（已支付不关——状态机守卫）；③ 库存回流（关单回补——NODE-738 回补）；④ 回流开抢通知（SCN-862）。
- 边界：① 关单与支付的竞态（支付回调与关单并发——version 守卫）；② 回流的库存校准（Redis 与 DB——NODE-738）；③ 关单的通知（用户——NODE-685）。

**答**：
```javascript
// 延迟关闭（NODE-693 延迟队列）：下单后登记
function scheduleOrderTimeout(orderId, delayMs = 15 * 60_000) { return delayedQueue.schedule('order-timeout', orderId, delayMs); }
function installOrderTimeoutHandler(consumer) {
  consumer.on('order-timeout', async (orderId) => {
    const r = await db.query(`UPDATE orders SET status = 'CLOSED', version = version + 1
      WHERE id = $1 AND status IN ('CREATED','PAYING') RETURNING sku, user_id`, [orderId]);   // 状态机守卫：条件更新赢不了就不关
    if (!r.rowCount) return;                             // 已支付 / 已关闭：不关（竞态防御；重复关单无副作用）
    const [order] = r.rows;
    const side = await Promise.allSettled([               // 关单已落库：善后各走各的，一个失败不挡其它的
      redis.incr(`stock:${order.sku}`),                  // 库存回流：Redis 立即（NODE-738）
      mq.publish('stock.refund', { sku: order.sku }),     // DB 侧回流：异步
      notify(order.user_id, { type: 'ORDER_CLOSED', note: '库存将回流' }),   // 用户通知（SCN-862）
    ]);
    const failed = side.map((s, i) => s.status === 'rejected' && ['redis', 'mq', 'notify'][i]).filter(Boolean);
    if (failed.length) await retryQueue.add('order-timeout-side', { orderId, failed });   // 回流 / 通知失败：进重试队列，别丢
  });
}
```

**评分点**:
- 延迟队列 + 状态机守卫（已支付不关）。
- 库存回流双通道（Redis 立即 + DB 异步——NODE-738）。
- 用户通知（SCN-862）。
- 幂等（version 条件更新——重复关单无副作用）。

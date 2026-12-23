---
title: [NODE-746] 笔试题——实现本地消息表完整版（同事务写入 + 顺序投递）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-746：手写本地消息表

**需求与边界**：
- 需求：事务内写消息表（NODE-653/NODE-733）——① 业务写入与消息写入同事务（原子性核心）；② 投递器 SKIP LOCKED 多实例（NODE-733）；③ 顺序投递（同聚合 ID 按序——分区 key）；④ schema 版本（事件演进——NODE-713）。
- 边界：① 消息表膨胀治理（已投递清理——TTL）；② 消费端幂等（at-least-once——NODE-651）；③ 死信（NODE-733 超限告警）。

**答**：
```javascript
// 1. 同事务写入（原子性核心）：业务与消息写在同一个事务里
async function saveOrderWithEvent(tx, order, event) {
  await tx.query('INSERT INTO orders ...', [order]);
  await tx.query(`INSERT INTO outbox (topic, agg_id, payload, schema_ver)
    VALUES ('order.created', $1, $2, 'v2')`, [order.id, JSON.stringify(event)]);   // 同事务
}
// 用法：db.transaction((tx) => saveOrderWithEvent(tx, order, event))
// 2. 投递器（NODE-733 SKIP LOCKED + 顺序）：整批在一个事务里，行锁才持得到标记完
async function flush() {
  await db.transaction(async (tx) => {
    const rows = await tx.query(`SELECT * FROM outbox WHERE delivered = false AND dead = false
      AND (next_retry IS NULL OR next_retry <= now())
      ORDER BY agg_id, id LIMIT 100 FOR UPDATE SKIP LOCKED`);
    for (const r of rows)
      try {
        await mq.publish(r.topic, { ...JSON.parse(r.payload), _ver: r.schema_ver },
          { key: r.agg_id });                                // 同聚合同分区（顺序）；版本号取 schema_ver 列
        await markDelivered(tx, r.id);
      } catch (e) { await markRetry(tx, r, e); }         // 退避/死信（NODE-733）
  });
}
// 3. 清理（膨胀治理）
function startOutboxCleanup(cron) {
  cron('0 3 * * *', () => db.query(
    `DELETE FROM outbox WHERE delivered = true AND delivered_at < now() - interval '7 days'`));
}
```

**评分点**:
- 同事务写入（原子性——本地消息表的核心价值）。
- SKIP LOCKED 多实例 + 同聚合顺序（分区 key——NODE-733）。
- schema 版本携带（事件演进——NODE-713 消费者兼容）。
- 已投递清理（表膨胀治理）。

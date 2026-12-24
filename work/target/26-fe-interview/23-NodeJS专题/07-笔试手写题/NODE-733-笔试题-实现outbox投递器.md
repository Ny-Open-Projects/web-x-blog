---
title: [NODE-733] 笔试题——实现 outbox 投递器（本地消息表扫描）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-733：手写 outbox 投递器

**需求与边界**：
- 需求：本地消息表投递（NODE-653）——① 扫描未投递消息（FOR UPDATE SKIP LOCKED——多实例不重复投）；② 投递成功标记（幂等——NODE-655）；③ 失败退避重试（次数上限——超限告警人工）；④ 顺序保证（同聚合的事件按序——分片按聚合 ID）。
- 边界：① SKIP LOCKED（多实例并发扫描不重复——同构）；② 投递至少一次（消费端幂等——NODE-651）；③ 批量投递性能（batch + 部分失败处理）。

**答**：
```javascript
async function outboxFlusher({ batch = 100 } = {}) {
  // 整批放在一个事务里：FOR UPDATE SKIP LOCKED 的行锁随事务持有，标记 delivered 之前别的实例拿不到这批
  const tx = await db.transaction();
  try {
    const rows = await tx.query(`SELECT * FROM outbox
      WHERE delivered = false AND dead = false AND (next_retry IS NULL OR next_retry <= now())
      ORDER BY id LIMIT $1 FOR UPDATE SKIP LOCKED`, [batch]);   // 多实例不重复；只取到了重试时间的
    for (const row of rows) {
      try {
        await mq.publish(row.topic, row.payload, { key: row.aggId });   // 同聚合同分区（顺序）
        await tx.query('UPDATE outbox SET delivered = true, delivered_at = now() WHERE id = $1', [row.id]);
      } catch (e) {
        const attempts = row.attempts + 1;
        if (attempts > 10) {                             // 超限告警人工
          await tx.query('UPDATE outbox SET dead = true WHERE id = $1', [row.id]);
          alert({ type: 'OUTBOX_DEAD', id: row.id, topic: row.topic });
        } else
          await tx.query(`UPDATE outbox SET attempts = $1, next_retry = now() + make_interval(secs => $2) WHERE id = $3`,
            [attempts, backoff(attempts), row.id]);      // 退避重试
      }
    }
    await tx.commit();
  } catch (e) {
    await tx.rollback();
    throw e;
  }
}
// 2s 扫描（秒级延迟）：用 6 段 cron（分 时 日 月 周 秒），
// '*/2s' 不是标准 cron 表达式，只有部分库支持
function startOutboxFlusher() { cron('*/2 * * * * *', outboxFlusher); }
```

**评分点**:
- FOR UPDATE SKIP LOCKED（多实例并发不重复投）。
- 同聚合 ID 分区 key（事件顺序保证——NODE-651）。
- 退避重试 + 超限死信告警（人工兜底）。
- 投递成功幂等标记（断点续投——进程重启不重复）。

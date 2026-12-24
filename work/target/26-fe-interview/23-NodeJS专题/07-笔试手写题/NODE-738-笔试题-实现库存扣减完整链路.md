---
title: [NODE-738] 笔试题——实现库存扣减链路（Redis 预扣 + DB 条件更新 + 回补）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-738：手写库存扣减

**需求与边界**：
- 需求：库存扣减完整链路（NODE-656）——① Redis Lua 预扣（准入）；② MQ 异步落库（削峰）；③ DB 条件更新（超卖最后防线）；④ 失败回补 Redis（补偿）；⑤ 对账校准（NODE-682）。
- 边界：① 预扣幂等（同订单重复预扣——订单号幂等键）；② MQ 消费失败回补（预扣成功落库失败——补偿闭环）；③ 分段库存可选（热点 sku 拆段——NODE-656）。

**答**：
```javascript
// 作废标记：落库失败并回补后，把订单记为「已作废」，
// MQ 重投时靠它识别，避免二次落库把 Redis 与 DB 拉偏
const VOID_KEY = (orderId) => `stock:void:${orderId}`;
const isVoided = async (orderId) => (await redis.get(VOID_KEY(orderId))) === '1';
const markVoided = async (orderId) => { await redis.set(VOID_KEY(orderId), '1', 'EX', 86400); };
const ackVoided = async (orderId) => { await redis.del(VOID_KEY(orderId)); };

// 1. Redis Lua 预扣（准入 + 幂等）：库存计数与订单防重记录是两个 key，放进同一个 key 会 WRONGTYPE
const DEDUCT = `
  if redis.call('hexists', KEYS[2], ARGV[1]) == 1 then return -2 end   -- 幂等：同订单
  local s = tonumber(redis.call('get', KEYS[1]))
  if s <= 0 then return -1 end                          -- 售罄
  redis.call('hset', KEYS[2], ARGV[1], 1)               -- 记订单防重
  redis.call('decr', KEYS[1]) return s - 1`;
async function deduct(sku, orderId) {
  const r = await redis.eval(DEDUCT, 2, `stock:${sku}`, `stock:orders:${sku}`, orderId);
  if (r === -1) throw new SoldOut();                    // 售罄
  if (r === -2) return;                                // 同订单重复请求：已经预扣过，不再发 MQ
  await mq.publish('stock-deduct', { sku, orderId });    // 2. 异步落库（削峰）
}
// 3. MQ 消费：DB 条件更新（最后防线）
function startStockConsumer(consumer) {
  consumer.on('stock-deduct', async ({ sku, orderId }) => {
    // 已作废的订单（上一轮落库失败并回补过）直接 ack：
    // 再落一次库会让 Redis 比 DB 多 1（回补加过一次，DB 又真扣了一次）
    if (await isVoided(orderId)) { ackVoided(orderId); return; }
    let row;
    try {
      row = await db.query(
        'UPDATE stock SET n = n - 1 WHERE sku_id = $1 AND n > 0 RETURNING id', [sku]);
    } catch (e) {
      // 落库失败：回补预扣的库存（补偿闭环），并标记本次预扣已作废，错误抛给 MQ
      await redis.incr(`stock:${sku}`);
      await markVoided(orderId);
      throw e;
    }
    if (row.rowCount === 0) {                           // DB 无库存：回补 Redis + 用户补偿
      await redis.incr(`stock:${sku}`);
      await notifySoldOut(orderId);                     // 用户侧补偿
    }
  });
}
// 4. 对账校准（NODE-682）
function startReconcile() {
  cron('0 * * * *', async () => {                        // Redis 与 DB diff
    const diff = await reconcileStock();
    if (diff) await syncRedis(diff);                     // 校准 Redis
  });
}
```

**评分点**:
- Redis Lua 预扣 + 订单幂等键（重复预扣防御——NODE-655）。
- DB 条件更新是超卖最后防线（Redis 只管准入）。
- 失败回补闭环（DB 无库存 → Redis 回补 + 用户补偿）。
- 定期对账校准（Redis/DB diff——NODE-682 联动）。

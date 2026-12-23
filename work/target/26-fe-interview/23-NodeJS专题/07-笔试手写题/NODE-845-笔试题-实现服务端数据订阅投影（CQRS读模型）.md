---
title: [NODE-845] 笔试题——实现 CQRS 读模型投影（事件→查询视图）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-845：手写读模型投影

**需求与边界**：
- 需求：CQRS 投影（NODE-713）——① 事件消费建投影（事件 → 查询视图——读模型）；② 重放重建（投影损坏 → 全量重建——NODE-713 自愈）；③ 投影延迟标注（查询带 freshness——SCN-675）；④ 投影版本（schema 变更——迁移）。
- 边界：① 投影与主库的一致性（最终一致——NODE-654 BASE）；② 重放的成本（全量重放耗时——后台任务，NODE-667）；③ 投影查询的路由（读模型查询入口——NODE-706 读写分离联动）。

**答**：
```javascript
// 投影 schema 版本：改了投影形态就升版本，读到旧版本就后台重放重建
const SCHEMA_VERSION = { sales_by_day: 1, user_orders: 1 };
const PROJECTIONS = Object.keys(SCHEMA_VERSION);
function installProjection(consumer, app) {
  let paused = null;                                    // 重建期间实时事件先攒着，重建完再补（否则重放 + 实时会重复累加）
  const rebuilding = new Set();
  const write = (p, e, table) => p === 'sales_by_day'
    ? projection.upsert(table, { day: dayOf(e.ts) }, { incr: e.amount })
    : projection.upsert(table, { userId: e.userId }, { push: e.orderId });
  // 一个事件落到各个投影；only / table 是重建时用的：只写这一个投影的影子表
  const applyEvent = (e, { only, table } = {}) =>
    Promise.all(PROJECTIONS.filter((p) => !only || p === only).map((p) => write(p, e, table ?? p)));
  async function rebuildProjection(name) {
    if (rebuilding.has(name)) return { name, skipped: 'IN_PROGRESS' };
    rebuilding.add(name); paused = [];
    try {
      const shadow = `${name}#rebuild`;                 // 重放进影子表：切换前读侧一直有完整数据
      await projection.clear(shadow);
      let applied = 0;
      await db.streamEvents(name, async (events) => {   // 全量重放（后台任务——NODE-667）：逐条 await，没写完不算完
        for (const e of events) { await applyEvent(e, { only: name, table: shadow }); applied++; }
        report({ name, applied });
      });
      await projection.setVersion(shadow, SCHEMA_VERSION[name]);
      await projection.swap(name, shadow);              // 原子切换
      await markProjectionFresh(name);
      return { name, applied };
    } finally {
      rebuilding.delete(name);
      const buffered = paused; paused = null;
      for (const e of buffered) await applyEvent(e);    // 重建期间攒下的实时事件补上
    }
  }
  consumer.on('order.paid', (e) => (paused ? paused.push(e) : applyEvent(e)));   // 事件消费 → 投影（NODE-713）
  app.get('/stats/sales', async (req, res) => {         // 读模型查询入口（NODE-706）
    if (rebuilding.has('sales_by_day')) return res.status(503).set('Retry-After', 5).json({ code: 'PROJECTION_REBUILDING' });
    if ((await projection.version('sales_by_day')) !== SCHEMA_VERSION.sales_by_day) rebuildProjection('sales_by_day');   // schema 变更 → 后台重建
    const filter = Object.fromEntries(['from', 'to', 'limit'].filter((k) => k in req.query).map((k) => [k, req.query[k]]));   // 查询条件只收白名单字段
    const data = await projection.query('sales_by_day', filter);
    res.json({ ...data, freshness: await projection.lag('sales_by_day') });   // 延迟标注（SCN-675）
  });
  return { rebuildProjection };
}
```

**评分点**:
- 事件消费建投影（NODE-713 CQRS 轻量版）。
- 重放重建自愈（NODE-713）。
- freshness 延迟标注（SCN-675 陈旧可见）。
- 投影版本迁移。

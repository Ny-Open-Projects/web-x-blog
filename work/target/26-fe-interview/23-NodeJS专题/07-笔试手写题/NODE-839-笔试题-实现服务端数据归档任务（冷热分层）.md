---
title: [NODE-839] 笔试题——实现数据归档任务（冷热分层 + 断点 + 校验）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-839：手写归档任务

**需求与边界**：
- 需求：数据归档——① 冷热分层（热表保留 N 月——冷数据迁归档库/对象存储）；② 分批迁移（小事务——OPS-331）；③ 归档校验（迁移前后行数/抽样——OPS-331 对账）；④ 归档检索（冷数据可查——延迟查询接口）。
- 边界：① 归档不可变（归档后只读）；② 归档期间的写入（归档窗口边界——写入绕过）；③ 保留期倒计时（保留策略）。

**答**：
```javascript
const ARCHIVE_TABLES = new Set(['orders', 'order_items']);   // 可归档的表：表名拼不进参数位，只认白名单
async function archiveTask(table, { olderThan = 90 } = {}) {
  if (!ARCHIVE_TABLES.has(table)) throw new Error(`TABLE_BLOCKED:${table}`);
  const cutoff = daysAgo(olderThan);
  const before = await archiveDb.count(table);           // 归档库原有行数：对账看的是这一轮的增量（之前归档过的也在里面）
  let cursor = 0, archived = 0;
  while (true) {
    const { rows } = await db.query(`SELECT * FROM ${table} WHERE ts < $1 AND id > $2 ORDER BY id LIMIT 1000`, [cutoff, cursor]);   // pg 的 query 回的是 { rows }
    if (!rows.length) break;
    const inserted = await archiveDb.insert(table, rows, { onConflict: 'skip' });   // 幂等写（主键冲突跳过）：删热表失败重跑不会在归档库多出重复行
    await db.query(`DELETE FROM ${table} WHERE id = ANY($1)`, [rows.map((r) => r.id)]);   // 删热表：整批的 id 一次删
    archived += inserted; cursor = rows.at(-1).id;
    await sleep(100);                                    // 限速（OPS-331）
  }
  const verify = (await archiveDb.count(table)) - before === archived;   // 行数对账（OPS-331）
  if (!verify) await alert({ type: 'ARCHIVE_VERIFY_FAIL', table, archived });
  await markArchived(table, cutoff, archived);           // 保留期倒计时起点
  return { archived, verify };
}
// 冷数据检索（延迟查询——检索）：只收白名单里的参数，别把 req.query 整个交给检索后端
function mountArchiveRoutes(app) {
  app.get('/archive/search', auditRole(), async (req, res) => {
    const { table, from, to } = req.query;
    if (!ARCHIVE_TABLES.has(table)) return res.status(400).json({ code: 'TABLE_BLOCKED' });
    res.json(await archiveDb.search({ table, from: Number(from), to: Number(to) }));
  });
}
```

**评分点**:
- 分批迁移限速（OPS-331 小事务）。
- 行数对账（迁移校验——OPS-331）。
- 归档不可变 + 保留期。
- 冷数据检索接口（归档可查）。

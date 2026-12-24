---
title: [NODE-775] 笔试题——实现审计日志（append-only + 检索 + 防篡改）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-775：手写审计日志

**需求与边界**：
- 需求：审计日志（OPS-220）——① append-only 存储（不可改删——权限隔离：应用账号只有 INSERT 权限）；② 检索（按主体/时间/动作）；③ 防篡改哈希链（每条含前条 hash——链式证据，SCN-631）；④ 敏感字段脱敏进审计。
- 边界：① 哈希链的验证任务（定期校验链完整性——断链告警）；② 审计写入与业务解耦（ALS 异步写——不阻塞业务，NODE-646）；③ 检索权限（审计只读角色）。

**答**：
```javascript
const stable = (o) => JSON.stringify(Object.keys(o).sort().reduce((a, k) => (a[k] = o[k], a), {}));   // 按键排序再序列化：落库读回后键序可能变

async function audit(entry) {
  const safe = redact(entry);                          // 敏感字段先脱敏再进审计（NODE-698）
  // 事务级 advisory lock 串行化写入：单行 FOR UPDATE 锁的是上一条，挡不住并发插入导致哈希链分叉
  await db.query('SELECT pg_advisory_xact_lock(7241)');
  const prev = await db.query('SELECT hash FROM audit ORDER BY id DESC LIMIT 1 FOR UPDATE');
  const prevHash = prev?.hash ?? 'GENESIS';
  const hash = sha256(stable({ ...safe, prev: prevHash }));   // 链式哈希
  await db.insert('audit', { ...safe, prev: prevHash, hash });   // append-only（应用账号无 UPDATE/DELETE 权限）
}
// 链完整性验证（定期——SCN-631）
async function verifyChain() {
  let prev = 'GENESIS';
  for (const e of await db.allAudit()) {
    const { id, hash, prev: linked, ...entry } = e;    // 落库是平铺的：去掉自增 id / hash / prev 还原出当时的 entry
    if (linked !== prev) return alert({ type: 'CHAIN_BROKEN', at: id });   // 链接对不上（被删过一条，或 prev 被改）
    if (hash !== sha256(stable({ ...entry, prev }))) return alert({ type: 'CHAIN_BROKEN', at: id });   // 内容被改
    prev = hash;
  }
  return { intact: true };
}
// 检索权限：只读角色（审计角色）
function registerAuditRoutes(app) {
  app.get('/audit/search', requireRole('auditor'), async (req, res) =>
    res.json(await auditSearch(req.query)));           // 按主体/时间/动作
}
```

**评分点**:
- append-only 权限隔离（应用账号只有 INSERT——不可改删）。
- 哈希链防篡改 + 定期验证（断链告警——SCN-631）。
- 检索权限审计角色。
- 敏感字段脱敏进审计（NODE-698 联动）。

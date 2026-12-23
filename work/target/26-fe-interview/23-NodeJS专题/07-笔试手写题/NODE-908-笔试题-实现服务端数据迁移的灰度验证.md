---
title: [NODE-908] 笔试题——实现数据迁移的灰度验证（迁移后读路径验证）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-908：手写迁移验证

**需求与边界**：
- 需求：迁移灰度验证（OPS-331）——① 迁移后读路径验证（新 schema 读——旧代码兼容， 三层）；② 迁移期间的双写校验（NODE-793）；③ 迁移完成的准出（验证通过——OPS-331 门禁）；④ 迁移回滚演练（NODE-766 down）。
- 边界：① 验证与迁移的分阶段（expand 后验证/migrate 后验证/contract 前验证——三节点）；② 验证失败的处理（暂停 contract）；③ 验证的成本（抽样——OPS-331）。

**答**：
```javascript
// 三节点门禁（OPS-331）：after = 这一步做完后验证，before = 这一步之前验证；table 由调用方传入
const MIGRATION_GATES = [
  { after: 'expand', check: async (t) => mergeResults(await dualWriteDriftCheck(t, { tolerance: 0.001 })) },   // NODE-793
  { after: 'migrate', check: async (t) => mergeResults(await countReconcile(t), await sampleVerify(t)) },   // 对账：两个都要过
  { before: 'contract', check: async (t) => mergeResults(await oldVersionReadsNew(await sampleRows(t))) },   // 三层
];
// 多项检查合并：不能写 a && b——a 返回的是 Promise（恒为真），a 失败会被吞掉
async function mergeResults(...results) {
  const rs = await Promise.all(results);
  return { pass: rs.every(r => r.pass), issues: rs.flatMap(r => (r.pass ? [] : r.issues ?? [r])) };
}
async function migrationGates(phase, table) {
  const gate = MIGRATION_GATES.find(g => g.after === phase || g.before === phase);
  if (!gate) return { skipped: true };                  // 这个阶段没有门禁
  const r = await gate.check(table);
  if (!r.pass) { await pauseMigration(table); return { blocked: true, issues: r.issues }; }   // 暂停
  markGatePassed(phase);
  return { pass: true };
}
// 回滚演练（NODE-766 down）：先确认真的能退回去
async function rollbackDrill(table) {
  const before = await snapshotCount(table);
  await runDownMigration(table);
  const ok = (await snapshotCount(table)) >= before;
  if (!ok) await runUpMigration(table);                 // 演练失败：补回
  return { ok };
}
```

**评分点**:
- 三节点门禁（expand/migrate/contract——OPS-331）。
- 旧版本读实测（三层）。
- 失败暂停（兜底）。
- 双写校验（NODE-793）。

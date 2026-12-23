---
title: [NODE-854] 笔试题——实现数据版本管理（schema 版本 + 读写兼容）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-854：手写数据版本

**需求与边界**：
- 需求：数据版本管理（OPS-331/OPS-205）——① schema 版本戳（每条数据带 schemaVer）；② 版本迁移读（旧版本数据 → 迁移函数链）；③ 写路径版本化（写当前版本——OPS-331 expand）；④ 版本兼容矩阵（各代码版本 × 各 schema 版本——OPS-211）。
- 边界：① 迁移链的注册（SNAP_MIGRATIONS）；② 版本兼容矩阵的校验（CI——门禁）；③ 版本戳与灰度标记联动（NODE-670）。

**答**：
```javascript
const CURRENT_SCHEMA_VER = 2;                          // 当前代码写出的 schema 版本（OPS-331 expand）
const RELEASED_VERSIONS = ['v1', 'v2'];                // 线上还在跑的代码版本
// 各代码版本读得了的最高 schema（只增不删的变更，旧代码读新数据也不出错）；没声明的版本门禁不过
const CODE_MAX_SCHEMA = { v1: 2, v2: 2 };
const canRead = (codeVer, schemaVer) => schemaVer <= (CODE_MAX_SCHEMA[codeVer] ?? 0);
// 读路径迁移链：MIGRATIONS[v] 把 v 版数据迁到 v + 1
const MIGRATIONS = { 1: (d) => ({ ...d, status: 'legacy' }), 2: (d) => d };
function readOrder(row) {
  const ver = row.schemaVer ?? 1;                     // 没带版本戳的老数据按第 1 版处理
  if (ver > CURRENT_SCHEMA_VER) { warn(`schema ${ver} 比代码新：回滚后旧代码读到了新版本写的数据（OPS-331）`); return row; }
  let data = row;
  for (let v = ver; v < CURRENT_SCHEMA_VER; v++) {
    if (!MIGRATIONS[v]) throw new Error(`NO_MIGRATION:${v}→${v + 1}`);
    data = MIGRATIONS[v](data);                        // 逐版本迁移
  }
  return data;
}
// 写路径：写当前版本（OPS-331 expand）；灰度期间哪个版本的代码在写，就写它读得了的最高版本（NODE-670）
async function writeOrder(order, { writerVer } = {}) {
  const schemaVer = writerVer ? Math.min(CODE_MAX_SCHEMA[writerVer] ?? 1, CURRENT_SCHEMA_VER) : CURRENT_SCHEMA_VER;
  return db.insert('orders', { ...order, schemaVer });   // 数据带 schema 版本戳
}
// 兼容矩阵校验（CI——门禁）：每个在网代码版本 × 每个可能出现的 schema 版本
function compatMatrixCheck() {
  const bad = [];
  for (const codeVer of RELEASED_VERSIONS)
    for (let v = 1; v <= CURRENT_SCHEMA_VER; v++)
      if (!canRead(codeVer, v)) bad.push(`${codeVer} 不能读 schema ${v}—— 门禁`);
  assert(bad.length === 0, bad.join('\n'));
  return bad;
}
```

**评分点**:
- schema 版本戳 + 迁移链。
- 写当前版本 / 读迁移（OPS-331 expand-contract）。
- 兼容矩阵 CI 校验（门禁）。
- 与灰度标记联动（NODE-670）。

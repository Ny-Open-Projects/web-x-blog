---
title: [NODE-847] 笔试题——实现 SQL 注入防御审计（参数化校验）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-847：手写 SQL 防御

**需求与边界**：
- 需求：SQL 注入审计（NODE-719）——① 参数化查询强制（拼接 SQL 检测——CI 扫描 + 运行时审计）；② 动态表名/列名的白名单（标识符白名单——不能参数化的部分）；③ 运行时审计（异常 SQL 模式告警——NODE-747）；④ ORM 的逃生舱审计（raw query 的白名单清单）。
- 边界：① CI 扫描（源码字符串拼接 SQL 检测——ENG-235）；② 运行时检测（query 拦截——用户输入出现在 SQL 位置）；③ 白名单管理（标识符白名单变更审计——OPS-219）。

**答**：
```javascript
// 运行时审计：拦截 raw query
function installSqlAudit(db) {
  db.on('query', (q) => {
    const tokens = extractUserInputTokens(q.bindings);
    // 参数值出现在 SQL 文本里 = 值被拼进去了（模板里的 ${} 到运行时早已替换完，查不到，那是 CI 扫描的事）
    if (tokens.some((t) => typeof t === 'string' && t.length >= 3 && q.sql.includes(t)))
      alert({ type: 'SQL_CONCAT_SUSPECT', sql: q.sql, stack: captureStack() });
    if (tokens.some((t) => /('|;|--|\bunion\b|\bdrop\b)/i.test(t) && appearsAsIdentifier(q.sql, t)))
      alert({ type: 'SQL_INJECT_SUSPECT', sql: q.sql });   // 用户输入出现在标识符位置
  });
}
// CI 扫描（ENG-235）：源码里 db.query 的模板串插值 / 字符串拼接
function scanSources(sourceFiles) {
  const re = /db\.(?:query|execute)\(\s*(?:`[^`]*\$\{|[^)`]*\+\s*[A-Za-z_$])/g;
  const hits = [];
  for (const [name, code] of Object.entries(sourceFiles)) {
    for (const m of code.matchAll(re)) hits.push({ file: name, line: code.slice(0, m.index).split('\n').length, snippet: m[0] });
  }
  for (const h of hits) fail(`SQL 拼接: ${h.file}:${h.line}`);
  return hits;
}
// 标识符白名单（动态表名 / 列名）：拼不进参数位的部分只能查白名单；白名单变更要留痕（OPS-219）
const ALLOWED_TABLES = new Set(['orders', 'goods']);
const ALLOWED_COLUMNS = { orders: ['id', 'status', 'user_id'], goods: ['id', 'price'] };
function allowTable(name, { by } = {}) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error('BAD_TABLE_NAME');
  ALLOWED_TABLES.add(name);
  return audit({ type: 'TABLE_WHITELIST_ADD', table: name, by });
}
function safeTable(name) { if (!ALLOWED_TABLES.has(name)) throw new Error('TABLE_BLOCKED'); return name; }
function safeColumn(table, col) {
  safeTable(table);
  if (!(ALLOWED_COLUMNS[table] ?? []).includes(col)) throw new Error('COLUMN_BLOCKED');
  return col;
}
```

**评分点**:
- 双层防御（CI 源码扫描 + 运行时审计——ENG-235）。
- 标识符白名单（动态表名——不能参数化的部分显式管理）。
- 用户输入位置检测（标识符位置 vs 参数位）。
- 白名单变更审计（OPS-219）。

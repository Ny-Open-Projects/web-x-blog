---
title: [AGT-438] 笔试题——实现 Text2SQL 安全执行管线（生成+校验+只读+熔断）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-438：手写 ChatBI 管线：DSL 生成、静态校验、只读执行、行级权限注入

**需求与边界**：
- 输入：自然语言问题、表 schema、指标口径、用户 ACL；输出：SQL+结果+口径说明。
- 边界要求：① SQL 静态校验（只读白名单：仅 SELECT；禁 DML/多语句/注释注入）；② 行级权限条件强制注入（覆盖模型生成）；③ LIMIT 强制与超时；④ 口径歧义触发澄清（AGT-431 联动）。

**答**：
```javascript
// 剥离 SQL 注释但保留字符串字面量：
//   - 用正则 /\/\*[\s\S]*\*\// 贪婪匹配会把「/* a */ x /* b */」整段吞掉，
//     中间的 x 被删掉，后面的注入反而躲过了校验；
//   - 'a--b' 里的 -- 不是注释，粗暴替换会破坏合法 SQL。
function stripSqlComments(sql) {
  let out = '';
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    if (ch === "'" || ch === '"') {                    // 字符串字面量整体保留
      const q = ch; out += ch; i++;
      while (i < sql.length) {
        if (sql[i] === '\\') { out += sql[i] + (sql[i + 1] ?? ''); i += 2; continue; }
        out += sql[i];
        if (sql[i] === q) { i++; break; }
        i++;
      }
      continue;
    }
    if (ch === '-' && sql[i + 1] === '-') {             // 行注释
      while (i < sql.length && sql[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && sql[i + 1] === '*') {             // 块注释（找最近的 */，不吞中间代码）
      const end = sql.indexOf('*/', i + 2);
      if (end === -1) { i = sql.length; break; }
      i = end + 2;
      continue;
    }
    out += ch; i++;
  }
  return out;
}
async function chatBI(question, { schema, metrics, acl, db }) {
  // 1. 解析与澄清
  const plan = await llm(`解析为 {metric, dims, timeRange, filters}。
    指标口径: ${JSON.stringify(metrics)}`, question);
  if (plan.ambiguous) return { clarify: plan.options };
  // 2. 生成 SQL
  let sql = await llm2sql(plan, schema);
  // 3. 静态校验：先剥掉注释再查；之后只执行这份剥过注释的 SQL
  //    （原样执行会把藏在「看似注释」里的多语句带进数据库）
  let stripped = stripSqlComments(sql).trim();   // LIMIT 强制会改写它，不能是 const
  // 关键字校验只看字符串字面量之外的部分，避免 'update' 这类合法字面量被误杀
  const forCheck = stripped.replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""');
  if (!/^select\b/i.test(stripped) || /;|into\s|update\b|delete\b|drop\b|alter\b|truncate\b/i.test(forCheck))
    return { error: '非只读 SQL，拒绝执行', sql };
  // 4. LIMIT 强制：缺失要补，已有的也要夹到上限
  //    （模型可能生成 LIMIT 1000000，只在缺失时补等于没限）
  const MAX_LIMIT = 1000;
  const limitMatch = stripped.match(/\blimit\s+(\d+)/i);
  if (limitMatch) {
    if (Number(limitMatch[1]) > MAX_LIMIT)
      stripped = stripped.replace(limitMatch[0], `LIMIT ${MAX_LIMIT}`);
  } else stripped += ` LIMIT ${MAX_LIMIT}`;
  // 5. 行级权限强制注入（包裹一层，覆盖模型生成）+ 只读连接执行
  sql = injectACL(stripped, acl);               // e.g. AND dept_id IN (...)
  const rows = await db.run(sql, { readOnly: true, timeout: 5000 });
  return { sql, rows: rows.slice(0, 50),
    caliber: metrics[plan.metric]?.desc ?? '标准口径',
    asOf: new Date().toISOString() };
}
function injectACL(sql, acl) {
  // 简化：在最外层包一层权限过滤
  // ACL 值必须逐个校验：直接 join 会让 '1) OR 1=1--' 这类值变成注入
  const ids = (acl ?? []).map(v => {
    const s = String(v);
    if (!/^[A-Za-z0-9_-]+$/.test(s))
      throw new Error('ACL 含非法标识符，拒绝执行');
    return s;
  });
  return `SELECT * FROM (${sql}) t WHERE t.dept_id IN (${ids.join(',')})`;
}
// 口径歧义：metrics 中同名多口径 → clarify 列出让用户选。
```

**评分点**:
- 静态校验完整：只读白名单、多语句/注释注入拦截、LIMIT 强制。
- 行级权限强制包裹注入（不信任模型生成的 WHERE）。
- 口径歧义澄清（AGT-431 联动），结果带口径说明与 asOf 时间戳。
- 只读连接+超时双保险，数字全部来自查询引擎（防幻觉计算）。

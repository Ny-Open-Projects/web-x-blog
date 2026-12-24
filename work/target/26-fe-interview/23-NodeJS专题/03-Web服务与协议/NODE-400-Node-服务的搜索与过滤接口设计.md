---
title: [NODE-400] Node 服务的搜索与过滤接口（深分页/竞态/复杂筛选）设计要点
date: 2026-11-19
categories: [Node.js与BFF]
tags: [前端面试, 面试题, 20]
type: 面试题
---

## NODE-400：搜索与过滤接口设计要点
**答**：
- 分页协议：cursor 分页（base64 编码游标：排序值 + id tiebreaker）替代 offset（深分页性能崩塌 NODE-337）；游标无状态可分享；变更插入不导致重复/漏数据（offset 的经典问题）。
- 过滤协议：筛选条件结构化（field=op:value 或 JSON filter 对象 + schema 校验）、白名单可过滤字段（防任意列查询拖库）、复杂筛选（区间/多值/嵌套）语法明确写文档（NODE-399）。
- 排序与一致性：排序字段白名单（防注入 NODE-354）+ 稳定排序（tiebreaker 保证翻页顺序一致）；总数估算（大结果集 count 优化：estimated 或 "1000+" 语义）。
- 性能：筛选组合多时走搜索引擎（NODE-387）而非 SQL 拼接；热门筛选组合缓存（NODE-353 singleflight）；超时保护（复杂查询 3s 超时降级简化查询）。
- 竞态配合：前端筛选竞态防护（AbortController 取消上一次请求），服务端响应带请求上下文（前端校验是否过期）。
```javascript
// cursor 分页实现
function encodeCursor(row) { return Buffer.from(JSON.stringify([row.created_at, row.id])).toString('base64'); }
function decodeCursor(cursor) { return JSON.parse(Buffer.from(cursor, 'base64').toString('utf8')); }

// 过滤协议：白名单字段 + 运算符 → SQL 片段与参数（值一律走占位符，绝不拼进 SQL）
const FILTERABLE = {
  status: { eq: '=', in: 'in' },
  category_id: { eq: '=', in: 'in' },
  price: { eq: '=', gte: '>=', lte: '<=' },
  created_at: { gte: '>=', lte: '<=' },
};
function buildFilter(filter = {}) {
  const where = [];
  const params = [];
  for (const [field, cond] of Object.entries(filter || {})) {
    const ops = FILTERABLE[field];                    // 白名单外字段直接忽略，防任意列查询拖库
    if (!ops) continue;
    for (const [op, value] of Object.entries(cond || {})) {
      const sqlOp = ops[op];                          // 未知运算符同样忽略
      if (!sqlOp) continue;
      if (sqlOp === 'in') {
        const arr = Array.isArray(value) ? value : [value];
        if (!arr.length) continue;
        const holes = [];
        for (const v of arr) { params.push(v); holes.push(`$${params.length}`); }
        where.push(`${field} in (${holes.join(', ')})`);
      } else {
        params.push(value);
        where.push(`${field} ${sqlOp} $${params.length}`);
      }
    }
  }
  return { where, params };
}
async function list({ filter, cursor, limit = 20 }) {
  const f = buildFilter(filter);
  const conds = [...f.where];
  const params = [...f.params];
  // 没有游标时用恒真条件占位；SQL 里的 $n 占位符与 params 顺序必须一一对应
  if (cursor) {
    const [createdAt, id] = decodeCursor(cursor);
    params.push(createdAt, id);
    conds.push(`(created_at, id) < ($${params.length - 1}, $${params.length})`);
  } else {
    conds.push("created_at < now() - interval '0 day'");
  }
  const where = `where ${conds.join(' and ')}`;
  const rows = await db.query(`select * from goods ${where} order by created_at desc, id desc limit ${limit + 1}`,
    params);
  return { items: rows.slice(0, limit),
    nextCursor: rows.length > limit ? encodeCursor(rows[limit - 1]) : null };
}
```

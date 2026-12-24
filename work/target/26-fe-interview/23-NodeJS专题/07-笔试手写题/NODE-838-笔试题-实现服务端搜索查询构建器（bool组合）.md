---
title: [NODE-838] 笔试题——实现搜索查询构建器（bool 组合 + 权重）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-838：手写查询构建器

**需求与边界**：
- 需求：ES 查询构建器（NODE-658）——① 多条件 bool 组合（must/should/filter——SCN-803 词源）；② 字段权重（multi_match boost——相关性）；③ 过滤器分离（filter 不算分——性能）；④ 分页与深度限制（NODE-696 游标 search_after）。
- 边界：① 用户输入的安全构建（注入防御——ES 查询注入参数化）；② 深分页限制（search_after 替代 from+size——ES 深分页限制；排序键末尾补唯一 id 兜底，翻页不漏不重）；③ 高亮与裁剪（SCN-658 结果加工）。

**答**：
```javascript
const FILTERABLE = new Set(['status', 'categoryId', 'tenantId', 'price']);   // 可过滤字段白名单
const SORTABLE = ['ts', 'price', '_score', 'id'];    // 可排序字段白名单（id 唯一，作游标兜底键）
function buildQuery({ q, filters, sort, after } = {}) {
  const safeSort = Array.isArray(sort) && sort.length > 0 && sort.every(s => Object.keys(s).every(k => SORTABLE.includes(k)));
  const bool = {
    must: q ? { multi_match: { query: q, fields: ['title^3', 'desc'],     // 字段权重（NODE-658）
      fuzziness: 'AUTO' } } : { match_all: {} },      // 只有过滤条件、没有关键词
    filter: Object.entries(filters ?? {})
      .filter(([f]) => FILTERABLE.has(f))             // 注入防御：字段名走白名单，值只进参数位——不拼接 DSL
      .map(([f, v]) => ({ [Array.isArray(v) ? 'terms' : 'term']: { [f]: v } })),   // filter 不算分（性能）
  };
  const sortSpec = safeSort ? sort : [{ _score: 'desc' }, { ts: 'desc' }];   // 排序字段同样白名单
  // search_after 要求排序键唯一：末尾补 id 兜底，避免同 _score/ts 翻页漏或重
  const sortWithId = sortSpec.some(s => Object.keys(s).includes('id')) ? sortSpec : [...sortSpec, { id: 'asc' }];
  const body = {
    query: { bool },
    sort: sortWithId,
    size: 20, highlight: { fields: { title: {}, desc: {} } },   // 高亮（SCN-658）
  };
  if (Array.isArray(after)) body.search_after = after;   // 深分页游标（NODE-696）：与 sort 一一对应
  return body;
}
```

**评分点**:
- bool 组合 + 字段权重（NODE-658 相关性）。
- filter 分离（不算分——ES 性能）。
- search_after 深分页（NODE-696 游标语义）。
- 注入防御（用户输入参数化——不拼 DSL）。

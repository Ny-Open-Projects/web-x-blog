---
title: [NODE-761] 笔试题——实现 GraphQL 复杂度限制与 per-request loader？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-761：手写 GraphQL 防护

**需求与边界**：
- 需求：GraphQL 网关防护（NODE-662）——① 复杂度计算（depth + 字段成本——恶意深查询防御）；② per-request Dataloader（NODE-742）；③ 错误脱敏（不泄露堆栈）；④ APQ（持久查询——防任意查询注入）。
- 边界：① 复杂度按字段声明（每字段 cost——列表字段 ×分页大小）；② introspection 生产禁用（schema 泄露防御）；③ 错误统一格式（errors 数组——message 脱敏 + extensions.code）。

**答**：
```javascript
function complexityRule({ maxCost = 1000 } = {}) {
  return (query) => {
    let cost = 0;
    visit(query, { Field: { enter: (node) => {
      cost += FIELD_COST[node.name.value] ?? 1;
      const arg = node.arguments?.find(a => a.name.value === 'first');
      if (arg) cost += (FIELD_COST[node.name.value] ?? 1) * intArg(arg) * 0.5;   // 列表 × 分页
      if (cost > maxCost) throw new GraphQLError('COST_EXCEEDED', { extensions: { code: 'TOO_COMPLEX' } });
    } } });
    return cost;
  };
}
function mountGraphQL(app) {
  const apq = new Map();                                 // APQ：hash → query（生产只接受已登记持久查询）
  app.use('/graphql', (req, res, next) => {
    const ext = req.body?.extensions?.persistedQuery;
    if (ext?.sha256Hash) {
      if (apq.has(ext.sha256Hash)) req.body.query = apq.get(ext.sha256Hash);
      else if (req.body.query) apq.set(ext.sha256Hash, req.body.query);
      else return res.status(200).json({ errors: [{ message: 'PersistedQueryNotFound' }] });
    } else if (process.env.NODE_ENV === 'production' && !req.body.query) {
      return res.status(400).json({ errors: [{ message: 'OnlyPersistedQueriesAllowed' }] });
    }
    next();
  });
  app.use('/graphql', graphqlHTTP({
    schema,
    introspection: process.env.NODE_ENV !== 'production', // 生产禁用自省（schema 泄露防御）
    context: () => ({ loaders: { user: new DataLoader(batch) } }),   // per-request（NODE-662）
    validationRules: [depthLimit(10), complexityRule()],   // 深度 + 复杂度都作为校验规则（graphql-http 没有 customValidateFn 选项）
    formatError: (e) => new GraphQLError(mask(e.message), { extensions: { code: e.extensions?.code } }),   // 脱敏
  }));
}
```

**评分点**:
- 复杂度按字段 cost + 列表放大（恶意深查询/大分页防御）。
- per-request Dataloader（NODE-742 安全红线）。
- formatError 脱敏（message 掩码 + code——NODE-676）。
- APQ/depthLimit 双防（任意查询注入）。

---
title: [NODE-809] 笔试题——实现 BFF 协议适配层（老 App 字段兼容映射）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-809：手写协议适配

**需求与边界**：
- 需求：老版本 App 协议兼容（NODE-712/NODE-694）——① 字段映射（新字段 → 老字段名——schema 版本映射表）；② 值转换（枚举值变更——v2 状态 → v1 状态映射）；③ 删字段的降级（老版本依赖的字段被删——降级值填充）；④ 版本检测（x-client-ver 路由适配器）。
- 边界：① 映射表版本化（每个 App 版本的映射——版本治理）；② 映射的 CI 校验（fixture 快照——BLD-299）；③ 降级值的声明（哪些字段能降级——语义单源约束，NODE-712）。

**答**：
```javascript
// 兼容映射表（per App 版本）：键 = 老字段名，from = 新字段名
const COMPAT = {
  '3.1': { fields: { discount: { from: 'promo', transform: v => v.amount },
    status: { from: 'state', map: { ACTIVE: 'ON', CLOSED: 'OFF' } },   // 枚举值映射
    removedField: { default: null } } },               // 删字段降级（NODE-809）
  '3.2': null,                                         // 无需兼容
};
// 选表：用「不高于客户端版本的最新一张」；客户端比表里最老的还老（或没报版本），就用最老的那张——不能直通
function pickRules(clientVer) {
  const cmp = (a, b) => {
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d; }
    return 0;
  };
  const keys = Object.keys(COMPAT).sort(cmp);
  if (!clientVer) return keys[0];
  return keys.filter(k => cmp(k, clientVer) <= 0).at(-1) ?? keys[0];
}
function adaptForClient(data, clientVer) {
  const rules = COMPAT[pickRules(String(clientVer))];
  if (!rules) return data;                             // 新版本直通
  const renamed = new Set(Object.values(rules.fields).map(r => r.from).filter(Boolean));
  return deepMap(data, obj => {                        // 逐个对象适配（嵌套 / 列表里的也要）
    const out = {};
    for (const [k, v] of Object.entries(obj)) if (!renamed.has(k)) out[k] = v;   // 没被改名的新字段
    for (const [oldKey, rule] of Object.entries(rules.fields)) {
      if (rule.from === undefined) { if (!(oldKey in obj)) out[oldKey] = rule.default; continue; }   // 被删的字段：降级值补上
      if (!(rule.from in obj)) continue;               // 新数据本来就没有这个字段：不凭空造
      let v = obj[rule.from];
      if (rule.transform) v = rule.transform(v);       // 值转换
      if (rule.map) v = rule.map[v] ?? rule.default;   // 枚举值映射；对不上的给降级值
      out[oldKey] = v;
    }
    return out;
  });
}
function deepMap(node, adapt) {                        // 深层适配：嵌套对象 / 列表项逐个过 adapt
  if (Array.isArray(node)) return node.map(x => deepMap(x, adapt));
  if (typeof node !== 'object' || node === null) return node;
  return adapt(Object.fromEntries(Object.entries(node).map(([k, v]) => [k, deepMap(v, adapt)])));
}
```

**评分点**:
- 映射表 per 版本（版本治理）。
- 枚举值映射（状态转换——语义兼容）。
- 删字段降级声明（default——NODE-712 语义单源约束）。
- deepMap 深层适配（嵌套/列表全覆盖）。

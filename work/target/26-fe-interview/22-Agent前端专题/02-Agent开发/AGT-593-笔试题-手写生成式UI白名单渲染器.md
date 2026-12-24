---
title: [AGT-593] 手写 UISchema 渲染守卫：白名单组件、深度限制、actionId 唯一、事件锁定？
date: 2026-11-21
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-593：手写 UISchema 渲染守卫：白名单组件、深度限制、actionId 唯一、事件锁定

**需求与边界**：
- 实现 renderUISchema(schema)：渲染模型输出的 UI schema。
- 边界要求：① 组件类型白名单外的整卡降级为 alt 文本；② 嵌套深度 ≤3、单卡组件数 ≤20（防恶意爆炸布局）；③ actionId 必须唯一且可定位（重复则丢弃重复项）；④ 已消费的 action 再次点击无效（锁定态）。

**答**：
```javascript
const ALLOWED = new Set(['button', 'select', 'form', 'card', 'text']);
const consumeRegistry = new Set();             // 已消费的 actionId
const MAX_DEPTH = 3, MAX_NODES = 20;
// 递归做三件事：白名单（含嵌套的子组件）、深度与数量限额、actionId 去重；不合规就抛 SCHEMA_*，由外层整卡降级
function sanitize(list, depth, budget, seen) {
  return list.map(c => {
    if (!c || !ALLOWED.has(c.type)) throw new Error('SCHEMA_TYPE');   // 嵌套里的非白名单组件同样拦截
    if (++budget.n > MAX_NODES) throw new Error('SCHEMA_LIMIT');      // 单卡组件总数（整棵树一起数）
    const kids = c.children == null ? [] : Array.isArray(c.children) ? c.children : null;
    if (!kids) throw new Error('SCHEMA_SHAPE');
    if (kids.length && depth + 1 > MAX_DEPTH) throw new Error('SCHEMA_LIMIT');   // 嵌套深度 ≤ 3
    if (c.actionId) {                          // 重复 actionId：重复项（连同其子树）丢弃
      if (seen.has(c.actionId)) return null;
      seen.add(c.actionId);
    }
    const node = { ...c };
    if (kids.length) node.children = sanitize(kids, depth + 1, budget, seen).filter(Boolean);
    else delete node.children;
    return node;
  }).filter(Boolean);
}
function renderUISchema(schema) {
  try {
    if (!Array.isArray(schema?.components)) throw new Error('SCHEMA_SHAPE');
    const tree = sanitize(schema.components, 0, { n: 0 }, new Set());
    return tree.map(node => renderTree(node));
  } catch (e) {
    if (!/^SCHEMA_/.test(e.message)) throw e;
    return renderAlt(schema?.alt ?? '该内容暂不支持交互展示');   // 整卡降级，不部分渲染
  }
}
function renderTree(node) {                    // 按树递归，嵌套布局不丢
  return renderNode(node, {
    actionId: node.actionId,
    consumed: consumeRegistry.has(node.actionId),                 // 锁定态
    onAction: node.actionId ? (value) => onAction(node.actionId, value) : null,
    children: (node.children ?? []).map(renderTree),
  });
}
function onAction(actionId, value) {
  if (consumeRegistry.has(actionId)) return;    // 已消费：锁定无效
  consumeRegistry.add(actionId);
  sendNextTurn({ uiAction: { actionId, value } });
}
```

**评分点**:
- 白名单外整卡降级（不部分渲染恶意混入项）；深度与数量双重限额。
- actionId 去重 + 消费锁定（防重复提交与注入重复按钮）。


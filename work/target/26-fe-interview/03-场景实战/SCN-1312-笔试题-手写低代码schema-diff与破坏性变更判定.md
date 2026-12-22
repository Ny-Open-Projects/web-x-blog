---
title: [SCN-1312] 笔试题：手写低代码 schema diff 与破坏性变更判定（发布前兼容性检查）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 低代码]
type: 笔试题
---

## SCN-1312：手写低代码 schema diff 与破坏性变更判定

**需求与边界**：
- 输入：旧、新两版 schema `{ nodes: [{ id, type, props: { [k]: { required } }, events: string[] }] }`。
- 输出：`{ breaking, nonBreaking, compatible }`，每项含 `{ id, kind, ... }`。
- 判定规则：删节点 / 节点 type 改变 / 新增必填 prop / 删除事件 → breaking；新增可选 prop / 删除 prop / 新增节点 → nonBreaking。
- 边界：按 `id` 对齐节点；`props` 缺省视为空对象；`events` 缺省视为空；输出顺序稳定（先旧节点按旧顺序，再新增节点）。

**答**：
```javascript
function diffSchema(oldSchema, newSchema) {
  const oldMap = new Map(oldSchema.nodes.map(n => [n.id, n]));
  const newMap = new Map(newSchema.nodes.map(n => [n.id, n]));
  const breaking = [];
  const nonBreaking = [];

  for (const [id, oldNode] of oldMap) {
    const newNode = newMap.get(id);
    if (!newNode) {
      breaking.push({ id, kind: 'REMOVED_NODE' });
      continue;
    }
    if (oldNode.type !== newNode.type) {
      breaking.push({ id, kind: 'TYPE_CHANGED', from: oldNode.type, to: newNode.type });
    }

    const oldProps = oldNode.props ?? {};
    const newProps = newNode.props ?? {};
    for (const [key, def] of Object.entries(newProps)) {
      if (key in oldProps) continue;
      if (def?.required) breaking.push({ id, kind: 'NEW_REQUIRED_PROP', prop: key });
      else nonBreaking.push({ id, kind: 'NEW_OPTIONAL_PROP', prop: key });
    }
    for (const key of Object.keys(oldProps)) {
      if (!(key in newProps)) nonBreaking.push({ id, kind: 'REMOVED_PROP', prop: key });
    }

    const oldEvents = new Set(oldNode.events ?? []);
    const newEvents = new Set(newNode.events ?? []);
    for (const ev of oldEvents) {
      if (!newEvents.has(ev)) breaking.push({ id, kind: 'REMOVED_EVENT', event: ev });
    }
  }

  for (const [id, node] of newMap) {
    if (!oldMap.has(id)) nonBreaking.push({ id, kind: 'ADDED_NODE', type: node.type });
  }

  return { breaking, nonBreaking, compatible: breaking.length === 0 };
}

const oldSchema = {
  nodes: [
    { id: 'form', type: 'Form', props: { layout: { required: false }, title: { required: true } }, events: ['submit', 'reset'] },
    { id: 'btn', type: 'Button', props: {}, events: ['click'] },
    { id: 'oldBox', type: 'Box', props: {} },
  ],
};
const newSchema = {
  nodes: [
    { id: 'form', type: 'Form', props: { layout: { required: false }, title: { required: true }, rules: { required: true } }, events: ['submit'] },
    { id: 'btn', type: 'Input', props: {} },
    { id: 'newBox', type: 'Box', props: {} },
  ],
};
console.log(JSON.stringify(diffSchema(oldSchema, newSchema), null, 2));
```

**评分点**：
- 按 `id` 建 Map 做 O(N) 对齐，而不是双层循环 O(N²)；
- 节点删除与类型变化必须判 breaking，避免线上已配置实例直接渲染失败；
- 新增 prop 区分 required：必填新增会让旧配置缺参，是 breaking；可选新增向后兼容；
- 删除事件判 breaking，防止绑定过该事件的业务逻辑静默失效；
- 输出顺序稳定（旧 schema 顺序 + 新增节点补尾），便于快照对比。

**追问**：
- 删除 prop 一定安全吗？——本题按非破坏处理；但若该 prop 曾被表达式引用或影响样式，需要结合引用扫描升级为 breaking，实际平台可加规则表。
- 如何做“变更影响面”给用户看？——结合页面实例表：先查哪些页面引用了受影响节点 id，区分“草稿/已发布”，并在升级向导里按 breaking 逐项要求确认或提供自动迁移器（动作同 SCN-1307）。
- 静态 schema 之外还要检查什么？——表达式引用的数据源/字段是否仍存在、权限点是否还在、自定义组件版本是否兼容，可复用 SCN-1303 的校验器组成完整发布门禁。

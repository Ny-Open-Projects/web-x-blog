---
title: [SCN-1303] 笔试题：手写低代码 schema 引用校验器（重复 id / 悬空父节点 / 依赖环）？
date: 2026-12-22
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战, 低代码]
type: 笔试题
---

## SCN-1303：手写低代码 schema 引用校验器

**需求与边界**：
- 输入：扁平节点列表 `[{ id, type, parentId, deps }]` 与已注册数据源名列表 `dataSources`；`deps` 形如 `{{ds.users}}`。
- 输出：`{ ok, errors: [{ code, nodeId, detail? }] }`，一次收集全部错误，不要遇到第一个就抛异常。
- 边界：① 重复 id 报 `DUP_ID`，保留首次出现的节点参与后续校验；② `parentId` 非空但不存在报 `MISSING_PARENT`；③ 表达式首段不在数据源白名单报 `UNKNOWN_DATASOURCE`；④ 父子链成环报 `CYCLE`，每环只报一次，不能死循环。

**答**：
```javascript
function validateSchema(nodes, dataSources = []) {
  const errors = [];
  const byId = new Map();
  for (const n of nodes) {
    if (byId.has(n.id)) errors.push({ code: 'DUP_ID', nodeId: n.id });
    else byId.set(n.id, n);
  }

  const ds = new Set(dataSources);
  for (const n of nodes) {
    if (n.parentId != null && !byId.has(n.parentId)) {
      errors.push({ code: 'MISSING_PARENT', nodeId: n.id, detail: n.parentId });
    }
    for (const dep of n.deps ?? []) {
      const m = /^\{\{\s*([A-Za-z_$][\w$]*)/.exec(dep);
      const root = m?.[1];
      if (!root || !ds.has(root)) {
        errors.push({ code: 'UNKNOWN_DATASOURCE', nodeId: n.id, detail: dep });
      }
    }
  }

  // 三色 DFS 查父链环：done 剪枝，visiting 判环
  const done = new Set();
  const visiting = new Set();
  const walk = (id, trail) => {
    if (done.has(id)) return;
    if (visiting.has(id)) {
      const from = trail.indexOf(id);
      errors.push({ code: 'CYCLE', nodeId: id, detail: [...trail.slice(from), id].join(' -> ') });
      return;
    }
    visiting.add(id);
    trail.push(id);
    const p = byId.get(id)?.parentId;
    if (p != null && byId.has(p)) walk(p, trail);
    trail.pop();
    visiting.delete(id);
    done.add(id);
  };
  for (const id of byId.keys()) walk(id, []);

  return { ok: errors.length === 0, errors };
}

const nodes = [
  { id: 'page', type: 'Page', parentId: null },
  { id: 'form', type: 'Form', parentId: 'page', deps: ['{{ds.users}}'] },
  { id: 'table', type: 'Table', parentId: 'form', deps: ['{{ds.orders}}', '{{missing.list}}'] },
  { id: 'loopA', type: 'Box', parentId: 'loopB' },
  { id: 'loopB', type: 'Box', parentId: 'loopA' },
  { id: 'form', type: 'Form', parentId: 'ghost' },
];
console.log(JSON.stringify(validateSchema(nodes, ['ds']), null, 2));
```

**评分点**：
- 重复 id 先建索引再校验，且不因重复记录覆盖掉原节点的父链；
- 表达式解析只取根标识符做白名单校验，不把整串表达式当数据源名；
- 环检测用 visiting / done 双集合，环路径可读且每个环只报一次；
- 各类错误统一收集，返回结构稳定，方便前端定位到节点高亮。

**追问**：
- schema 规模上万时怎么优化？——错误收集是 O(N)，父链遍历加路径压缩/缓存；另外可把 `deps` 解析结果缓存，增量校验只跑改动节点及其父链。
- 为什么不用 `JSON.stringify` 判环？——对象引用或不可序列化值会失真，而且无法给出环路径。

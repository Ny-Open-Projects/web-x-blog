---
title: [NODE-920] 笔试题——实现发布依赖运行时验证（canary 实际调用了谁）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-920：手写运行时验证

**需求与边界**：
- 需求：运行时依赖验证（OPS-231）——① canary 出站调用捕获（trace——NODE-645）；② 实际依赖 vs 声明依赖 diff（OPS-260）；③ 版本验证（依赖的版本）；④ 未知依赖的告警（未声明依赖——OPS-260）。
- 边界：① trace 采样的覆盖率（canary 全量——OPS-203）；② 依赖发现的延迟（首次调用后——预热触发，SCN-895）；③ 未知依赖的处置（注册或移除——OPS-260）。

**答**：
```javascript
// 声明依赖支持两种写法：[{ name, version }] 或 { name: version }
function declaredMap(declaredDeps = []) {
  const entries = Array.isArray(declaredDeps)
    ? declaredDeps.map(d => [d.name ?? d, d.version])
    : Object.entries(declaredDeps).map(([name, v]) => [name, typeof v === 'object' ? v.version : v]);
  return new Map(entries);
}
async function runtimeDependencyVerify(release) {
  // 出站捕获（NODE-645）：canary 版本全量采样（OPS-203）；首次调用后才有数据，先用预热流量触发（SCN-895）
  const spans = await traces.outboundSpans({ version: release.canaryVer });
  const versions = new Map();                          // 实际依赖 → 观察到的版本集合（灰度期可能有多个）
  for (const s of spans) {
    if (!versions.has(s.target)) versions.set(s.target, new Set());
    versions.get(s.target).add(s.version);
  }
  const actual = [...versions.keys()];                 // 实际依赖
  const declared = declaredMap(release.declaredDeps);
  const undeclared = actual.filter(d => !declared.has(d));   // 未声明（OPS-260）
  const versionMismatch = actual                       // 版本验证：声明之外的版本都算不符
    .filter(d => declared.has(d) && !versions.get(d).has(declared.get(d)))
    .map(d => ({ dep: d, declared: declared.get(d), actual: [...versions.get(d)] }));
  return {
    actual, undeclared, versionMismatch,
    action: undeclared.length ? 'REGISTER_OR_REMOVE' : 'OK',   // OPS-260
    gate: !undeclared.length && !versionMismatch.length ? 'PASS' : 'BLOCK',   // 门禁联动（OPS-229）
  };
}
```

**评分点**:
- 出站 trace 捕获（canary 全量——OPS-203）。
- 未声明依赖检测（OPS-260）。
- 版本 mismatch。
- 门禁联动（OPS-229）。

---
title: [NODE-850] 笔试题——实现灰度实例指标隔离统计（per 版本切片）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-850：手写指标隔离

**需求与边界**：
- 需求：版本维度指标（OPS-231）——① 指标按版本切片（version label——OPS-231 样本侧版本）；② 版本聚合统计（canary vs stable 对比——NODE-798）；③ 版本残留监控（OPS-301）；④ 指标标签基数控制（label 组合爆炸——SCN-850 约束）。
- 边界：① label 基数治理（version label 基数 = 活跃版本数——上限约束，OPS-256 版本堆积）；② 指标采集的版本注入（buildinfo——ENG-309）；③ 聚合的对账（版本流量占比 = 100%——完整性）。

**答**：
```javascript
// 指标注入版本 label（OPS-231）：版本取自构建信息，不收请求里带的值
const versionLabel = () => BUILD.commit.slice(0, 8);
function recordRequest(dims = {}) { metrics.push('http_requests', 1, { ...dims, version: versionLabel() }); }
// 版本对比（NODE-798）
async function versionCompare(a, b, metric) {
  const [ca, cb] = await Promise.all([metrics.slice(metric, { version: a }), metrics.slice(metric, { version: b })]);
  return { a: ca.p50, b: cb.p50, delta: ca.p50 - cb.p50,
    significant: ca.samples > 100 && cb.samples > 100 };   // 样本下限（OPS-203）
}
// label 基数治理（OPS-256）：version label 的基数 = 活跃版本数，上限 5
async function checkVersionCardinality(limit = 5) {
  const activeVersions = [...new Set(await metrics.labels('version'))];
  if (activeVersions.length > limit) warn(`版本 label 基数 ${activeVersions.length} 超 ${limit}——OPS-256 堆积治理`);
  return activeVersions;
}
// 版本残留监控（OPS-301）：非当前版本仍有流量 → 告警
async function checkVersionResidual(currentVersion) {
  const stale = (await metrics.labels('version')).filter(v => v !== currentVersion);
  const residual = [];
  for (const v of stale)
    if ((await metrics.slice('http_requests', { version: v })).samples > 0) residual.push(v);
  if (residual.length) warn(`旧版本残留流量: ${residual.join(',')}`);
  return residual;
}
// 流量占比完整性：各版本占比之和 = 100%
function checkTrafficSplit(versionPct, { tolerance = 1e-6 } = {}) {
  const total = Object.values(versionPct).reduce((s, x) => s + x, 0);
  return { total, ok: Math.abs(total - 100) <= tolerance };   // 浮点求和别用 === 100
}
```

**评分点**:
- 版本 label 注入（样本侧版本——OPS-231）。
- 版本对比带样本下限（OPS-203）。
- label 基数治理（版本堆积——OPS-256）。
- 流量占比完整性校验（100%）。

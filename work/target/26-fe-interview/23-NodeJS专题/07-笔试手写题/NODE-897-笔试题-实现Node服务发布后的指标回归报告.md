---
title: [NODE-897] 笔试题——实现发布后指标回归报告（自动生成）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-897：手写回归报告

**需求与边界**：
- 需求：发布回归报告（OPS-298）——① 多指标回归（错误率/延迟/资源 vs 前版本——OPS-239）；② 自动叙述（结论模板）；③ 标注（发版/活动）；④ 报告归档（发布档案——OPS-248）。
- 边界：① 对比窗口（发布后 1h——OPS-246 混合段剔除）；② 最差三件事（强制）；③ 报告的分发（团队/管理层——两版）。

**答**：
```javascript
async function releaseRegressionReport(release) {
  const after = await metrics.slice({ version: release.version, window: cut(release, 3600_000) });   // 混合段剔除
  const before = await metrics.slice({ version: release.stableVer });
  const rows = metricCompare(after, before);           // OPS-239 对比
  const worst = [...rows].sort(byRegression).slice(0, 3);   // 最差三件（强制）：复制后排序，明细保持原顺序
  const annotations = await eventsIn(release.window);  // 标注
  const narrative = autoNarrative(rows, worst);        // 结论模板
  const archive = await releaseArchive(release, { rows, worst, narrative });   // 发布档案（OPS-248）
  // 两版分发：团队版带全量明细，管理层版只带结论与最差三件
  const editions = { team: { narrative, rows, worst, annotations }, management: { narrative, worst, annotations } };
  await distribute(release, editions);
  return { ...editions.team, archive };
}
```

**评分点**:
- 多指标对比 + 混合段剔除（OPS-239）。
- 最差三件强制 + 自动叙述。
- 标注（发版/活动）+ 档案归档（OPS-248）。
- 两版分发。

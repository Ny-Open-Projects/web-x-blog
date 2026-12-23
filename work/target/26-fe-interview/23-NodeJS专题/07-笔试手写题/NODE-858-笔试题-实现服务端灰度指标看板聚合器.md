---
title: [NODE-858] 笔试题——实现灰度指标看板聚合器（对比+门槛+放量建议）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-858：手写灰度看板

**需求与边界**：
- 需求：灰度看板数据（OPS-239）——① 硬指标自动判定（错误率/延迟/CPU——OPS-239 分区）；② 软指标趋势（转化——不下结论）；③ 放量建议（下一档门槛达成状态——OPS-242）；④ 降级聚合（NODE-690）。
- 边界：① 对比基线动态（OPS-304）；② 样本量下限（OPS-203）；③ 汇总为 IM 卡片（OPS-325 日报联动）。

**答**：
```javascript
async function grayDashboard(releaseId, { minSamples = 100 } = {}) {
  const release = await getRelease(releaseId);         // 发布信息：canary / stable 版本从这取
  const canary = await versionMetrics(release.canaryVer);
  const stable = await versionMetrics(release.stableVer);   // stable 就是对比基线（OPS-304）
  const hard = {
    errorRate: verdict(canary.errorRate, stable.errorRate, { max: 1.5 }),
    p99: verdict(canary.p99, stable.p99, { max: 1.3 }),   // OPS-239 分区
    cpu: verdict(canary.cpu, stable.cpu, { max: 1.4 }),
  };
  const soft = { conversion: trendOnly(canary.conversion, stable.conversion) };   // 不下结论
  const fails = Object.entries(hard).filter(([, v]) => v !== 'OK').map(([k]) => k);   // 硬指标不合格项
  const samples = Math.min(canary.samples, stable.samples);
  const ready = fails.length === 0 && samples >= minSamples;   // OPS-203/OPS-242 门槛：两边样本都要够
  const waiting = [...fails, ...(samples < minSamples ? ['样本不足'] : [])];
  return {
    hard, soft, ready, samples,
    rampSuggest: ready ? '可放量' : `等待: ${waiting.join(' / ')}`,   // OPS-242
    degraded: await degradeSummary(releaseId),         // NODE-690
    card: grayCardIM({ hard, ready }),                 // OPS-325 IM 卡片
  };
}
```

**评分点**:
- 硬/软分区（OPS-239）。
- 门槛判定 + 放量建议（OPS-242）。
- 样本量下限（OPS-203）。
- 降级聚合 + IM 卡片（NODE-690/OPS-325）。

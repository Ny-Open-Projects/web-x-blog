---
title: [NODE-871] 笔试题——实现灰度实例看板与自动判定（指标+门槛+IM）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-871：手写灰度看板

**需求与边界**：
- 需求：灰度看板与判定（OPS-239/NODE-798）——① 实例维度指标（per 实例——版本切片）；② 门槛判定（OPS-242）；③ IM 卡片推送（OPS-325）；④ 摘流联动（NODE-820）。
- 边界：① 动态基线（OPS-304）；② 样本下限（OPS-203）；③ 门槛判定与放量建议（OPS-242 自动上限）。

**答**：
```javascript
const STAGES = [1, 5, 25, 50, 100];                     // 灰度档位
async function grayBoard(release, { minSamples = 100 } = {}) {
  const canary = await instanceMetrics(release.canaryInstances);   // per 实例
  const stable = await instanceMetrics(release.stableInstances);
  const verdicts = hardVerdict(canary, stable, dynamicBaseline());   // 动态基线（OPS-304）
  const fails = Object.entries(verdicts).filter(([, v]) => v !== 'OK').map(([k]) => k);
  const samples = Math.min(canary.samples, stable.samples);
  const ready = fails.length === 0 && samples >= minSamples;   // 门槛（OPS-242/OPS-203）：两边样本都要够
  const target = STAGES.find((s) => s > release.stage) ?? 100;   // 下一档
  let decision = 'WAIT';                                 // 样本不够：只观察
  if (fails.length) { await unrouteUnhealthy(release); decision = 'UNROUTE'; }   // 摘流联动（NODE-820）
  else if (ready && release.autoRamp && target <= 25) { await rampTo(target); decision = 'AUTO_RAMP'; }   // 自动放量（≤25% 上限——OPS-242）
  else if (ready) decision = 'HUMAN_RAMP';               // >25%：交给人来放
  await imCard({ verdicts, ready, decision, target });   // IM 卡片（OPS-325）
  return { verdicts, ready, decision, target, samples };
}
```

**评分点**:
- per 实例指标（版本切片）。
- 动态基线 + 样本下限（OPS-304/OPS-203）。
- 自动放量上限（≤25%——OPS-242）。
- 摘流联动 + IM 卡片（NODE-820/OPS-325）。

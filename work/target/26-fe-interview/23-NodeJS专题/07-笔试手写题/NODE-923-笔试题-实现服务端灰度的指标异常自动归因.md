---
title: [NODE-923] 笔试题——实现灰度指标异常自动归因（异常→候选原因）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-923：手写异常归因

**需求与边界**：
- 需求：灰度异常归因（OPS-234）——① 异常检测（三类检测）；② 候选原因排序（变更集关联）；③ 排除项列出（候选语义）；④ 归因报告（人工确认前）。
- 边界：① 候选的置信度；② 变更集来源（发版/配置/依赖——OPS-260）；③ 归因与决策树联动（OPS-234）。

**答**：
```javascript
async function anomalyAttribution(anomaly, release, { minConfidence = 0.3 } = {}) {
  const changes = await changesets.in(anomaly.window);   // 变更集（发版 / 配置 / 依赖，OPS-260）
  const candidates = changes.map(c => ({
    change: c, confidence: correlate(c, anomaly.series),   // 置信度
  })).sort((a, b) => b.confidence - a.confidence);
  const excluded = await exclusions(anomaly);          // 排除项（语义）
  // 归因报告在人工确认前只是「疑似」：决策树联动给的是建议动作，不自动执行（OPS-234）
  const top = candidates.find(c => c.confidence >= minConfidence);
  return {
    candidates, excluded,
    summary: autoSummary(anomaly, candidates),         // 「疑似」措辞
    decisionTree: top ? { status: 'PENDING_HUMAN_CONFIRM', suggested: routeToOps234(anomaly, top) } : 'MANUAL',
    humanConfirmed: false,                             // 人工确认前
  };
}
```

**评分点**:
- 候选原因 + 置信度。
- 排除项列出（语义）。
- 决策树联动（OPS-234）。
- 人工确认前标记。

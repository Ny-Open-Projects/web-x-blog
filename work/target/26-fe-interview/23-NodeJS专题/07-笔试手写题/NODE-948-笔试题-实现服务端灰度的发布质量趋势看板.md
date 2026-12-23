---
title: [NODE-948] 笔试题——实现发布质量趋势看板（发布模式分析）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-948：手写质量趋势

**需求与边界**：
- 需求：发布质量趋势（ENG-323）——① 发布模式分析（星期/时段/变更大小）；② 高危模式识别；③ 趋势与基线；④ 模式→规则回灌（OPS-322）。
- 边界：① 样本下限；② 相关非因果；③ 报告的消费（发布日历回灌——OPS-258）。

**答**：
```javascript
async function releaseQualityTrend(releases) {
  const patterns = analyzePatterns(releases, { dims: ['weekday', 'hour', 'size'],
    minSamples: 5, baseline: 'overall' });             // 发布模式分析：三维 + 样本下限
  // 高危模式：失败率超过基线 2 倍；基线为 0 时一次失败就会变成「无穷倍」，不算
  const highRisk = patterns.filter(p => p.base > 0 && p.rate > p.base * 2);
  return {
    patterns, highRisk,
    rules: highRisk.map(p => p.ruleSuggest).filter(Boolean),   // 高危模式 → 规则回灌（OPS-322）
    trend: qualityTrend(releases),                     // 趋势与基线
    note: '模式相关性，非因果',
  };
}
```

**评分点**:
- 三维模式分析。
- 高危模式 → 规则回灌（OPS-322）。
- 样本下限 + 相关非因果。
- 趋势。

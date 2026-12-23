---
title: [NODE-990] 笔试题——实现 SLA 趋势预测（达标率回归预测）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-990：手写趋势预测

**需求与边界**：
- 需求：趋势预测——① 回归模型（线性趋势——斜率）；② 预测输出（下月达标率预测）；③ 预测的消费（预防性扩容——NODE-834）；④ 预测的置信（区间）。
- 边界：① 历史数据排除事件；② 预测的置信区间；③ 预测的消费联动（NODE-834）。

**答**：
```javascript
const interceptOf = (reg) => reg.intercept ?? reg.b ?? 0;   // 有的回归实现把截距记在 b 上
async function slaTrendForecast(sla, { excludeEvents = true, events = [], applyAction = true } = {}) {
  const history = await monthlyCompliance(sla, 12, { exclude: excludeEvents ? events : null });   // 排除事件
  if (history.length < 3) return { forecast: null, ci: null, atRisk: false, action: null, reason: 'HISTORY_TOO_SHORT' };   // 样本太少不出预测
  const reg = linearRegression(history.map((h, i) => ({ x: i, y: h })));
  const forecast = reg.slope * history.length + interceptOf(reg);   // 下月预测：x = 现有月数
  const ci = confidenceInterval(history, reg);         // 区间
  const atRisk = forecast < sla.slo.compliance;        // 风险
  return {
    forecast, ci, atRisk,
    action: atRisk && applyAction ? await scalePreemptively(sla) : null,   // 预防性扩容（NODE-834）；只要预测不要动作时关掉
  };
}
```

**评分点**:
- 回归模型 + 事件排除。
- 置信区间。
- 预防性扩容（NODE-834）。

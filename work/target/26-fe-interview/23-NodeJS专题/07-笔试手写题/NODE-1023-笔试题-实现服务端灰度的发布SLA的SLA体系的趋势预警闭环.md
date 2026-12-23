---
title: [NODE-1023] 笔试题——实现 SLA 趋势预警闭环（预测→行动→验证→复盘）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1023：手写预警闭环

**需求与边界**：
- 需求：预警闭环——① 预测；② 行动；③ 行动验证（SCN-865）；④ 复盘（OPS-248）。
- 边界：① 预测的置信；② 行动的优先级（OPS-202）；③ 审计（OPS-273）。

**答**：
```javascript
async function trendClosedLoop(sla, { minConfidence = 0.7 } = {}) {
  const forecast = await slaTrendForecast(sla);        // 预测
  if (!forecast.atRisk || forecast.confidence < minConfidence) return;   // 没风险、或预测的置信度不够：不行动
  const actions = await trendPrevention(sla);          // 行动
  const verified = await Promise.all(actions.map(a => verifyAction(a)));   // 验证（SCN-865）
  await slaPostmortem({ forecast, actions, verified });   // 复盘（OPS-248）
  audit({ sla: sla.id, forecast, actions, verified });    // 审计（OPS-273）
  return { forecast, verified };
}
```

**评分点**:
- 预测→行动→验证→复盘四步。
- 置信+ 审计（OPS-273）。

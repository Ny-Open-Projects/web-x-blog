---
title: [NODE-951] 笔试题——实现发布决策自动建议器（放行/延迟/缩小范围）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-951：手写决策建议

**需求与边界**：
- 需求：决策建议器（OPS-283）——① 多因子聚合（健康度/历史/日历/风险——OPS-283）；② 建议分级（PROCEED/DELAY/NARROW——OPS-283）；③ 建议可解释（OPS-283）；④ 建议不替代决策（OPS-283）。
- 边界：① 健康度因子（OPS-283 带病发布拦截）；② 历史画像（OPS-329）；③ 建议的置信度（OPS-283）。

**答**：
```javascript
async function releaseAdvice(plan) {
  const factors = {
    health: await systemHealth(),                      // 带病发布拦截（OPS-283）
    history: await similarSuccessRate(plan),           // 历史画像（OPS-329）
    calendar: await calendarConflicts(plan),
    risk: await riskLevel(plan),                       // OPS-297
  };
  const reasons = [];                                  // 每个触发的因子都记一条：建议要可解释（OPS-283）
  let advice = 'PROCEED', block = false;
  if (factors.health.degraded) { advice = 'DELAY'; block = true; reasons.push('系统异常'); }
  if (factors.calendar.conflict) { advice = 'DELAY'; reasons.push('日历冲突'); }   // 延期的建议盖过收窄
  if (factors.history.successRate < 0.8 && advice === 'PROCEED') advice = 'NARROW-SCOPE';
  if (factors.history.successRate < 0.8) reasons.push('历史成功率低');
  const risk = factors.risk?.level ?? factors.risk;    // 风险因子参与判定：高风险变更建议收窄范围
  if (risk === 'high' && advice === 'PROCEED') advice = 'NARROW-SCOPE';
  if (risk === 'high') reasons.push('高风险变更');
  return { advice, block, reasons, factors, confidence: dataConfidence(factors),
    note: '建议供决策参考（OPS-283）' };
}
```

**评分点**:
- 多因子聚合（OPS-283）。
- 建议分级 + 可解释（OPS-283）。
- 带病发布拦截（OPS-283）。
- 历史画像（OPS-329）。

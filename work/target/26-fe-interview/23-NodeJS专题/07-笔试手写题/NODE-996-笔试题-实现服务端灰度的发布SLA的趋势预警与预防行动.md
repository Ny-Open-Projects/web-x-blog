---
title: [NODE-996] 笔试题——实现 SLA 趋势预警与预防行动（预测→行动）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-996：手写趋势行动

**需求与边界**：
- 需求：趋势预警行动——① 趋势预测（回归）；② 预警的触发（预测低于 SLO）；③ 预防行动清单（扩容/降级预案/SLA 修正——NODE-834/NODE-965）；④ 行动的执行与验证。
- 边界：① 预测的置信；② 行动的优先级（OPS-202）；③ 行动的审计（OPS-273）。

**答**：
```javascript
async function trendPrevention(sla) {
  const forecast = await slaTrendForecast(sla, { applyAction: false });   // 预测：只取预测，动作由下面的清单统一执行
  if (!forecast.atRisk || forecast.forecast == null) return { atRisk: !!forecast.atRisk, forecast, done: [] };
  const actions = [                                   // 预防行动清单：按优先级执行（OPS-202）
    { name: 'scale', priority: 1, run: () => scalePreemptively(sla) },      // 扩容（NODE-834）
    { name: 'degrade-matrix', priority: 2, run: () => verifyDegradeMatrix(sla) },   // 降级预案（OPS-329）
    { name: 'sla-change', priority: 3, run: () => proposeSlaChange(sla, { to: forecast.ci[0] }) },   // SLA 修正：按区间下限提
  ];
  const done = [];
  for (const a of [...actions].sort((x, y) => x.priority - y.priority)) {
    const r = await a.run();
    await audit({ sla: sla.id, action: a.name, result: r });   // 审计（OPS-273）：成功的那一步也要记
    done.push({ action: a.name, ok: !!r?.ok });
    if (r?.ok && a.priority === 1) break;              // 扩容解决即停止
  }
  return { atRisk: true, forecast, done };
}
```

**评分点**:
- 趋势预测复用。
- 预防行动清单（扩容/降级/SLA 修正——NODE-834/OPS-329/965）。
- 优先级执行 + 审计（OPS-202/OPS-273）。

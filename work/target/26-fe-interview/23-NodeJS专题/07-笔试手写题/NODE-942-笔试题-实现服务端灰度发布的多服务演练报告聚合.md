---
title: [NODE-942] 笔试题——实现多服务演练报告聚合（覆盖度全景）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-942：手写演练聚合

**需求与边界**：
- 需求：演练聚合（OPS-279）——① 多服务演练报告聚合；② 覆盖度全景（服务×故障模式矩阵——OPS-279）；③ 债务清单（OPS-279）；④ 聚合的告警（覆盖度下降——OPS-279）。
- 边界：① 聚合的维度（服务/故障模式/时间——OPS-279）；② 债务的排序（风险×时间——SCN-327 利息模型）；③ 报告的消费（演练排期——OPS-279）。

**答**：
```javascript
async function drillCoverageMatrix(services, failureModes, drills) {
  const matrix = {};                                   // 服务 × 故障模式（OPS-279）
  for (const s of services)
    matrix[s] = failureModes.map(m => ({
      service: s, mode: m, risk: riskOf(s, m),         // 风险因子：债务的利息排序要用
      drilled: drilledRecently(s, m, 30), result: drillResult(s, m),
    }));
  const cells = Object.values(matrix).flat();          // matrix 是对象、没有 flat：先把各服务的格子摊平
  const interest = c => c.risk * monthsSince(c);       // 利息 = 风险 × 未演练时长（SCN-327）
  const debt = cells.filter(c => !c.drilled).sort((a, b) => interest(b) - interest(a));   // 债务清单
  const coverage = cells.length ? cells.filter(c => c.drilled).length / cells.length : 1;   // 覆盖度全景
  if (coverage < 0.8) alert({ type: 'DRILL_COVERAGE_LOW', coverage });   // 覆盖度下降告警
  return { matrix, coverage, debt, schedule: debtToSchedule(debt) };   // 报告的聚合 → 演练排期
}
```

**评分点**:
- 服务×故障模式矩阵（OPS-279）。
- 债务利息排序（SCN-327）。
- 覆盖度告警（OPS-279）。
- 演练排期输出。

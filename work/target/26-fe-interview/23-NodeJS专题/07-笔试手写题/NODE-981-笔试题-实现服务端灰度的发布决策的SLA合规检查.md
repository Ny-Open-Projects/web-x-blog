---
title: [NODE-981] 笔试题——实现发布决策 SLA 合规检查（决策时效合规）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-981：手写 SLA 合规

**需求与边界**：
- 需求：决策 SLA 合规——① 决策时效合规检查（历史决策延迟 vs SLA）；② 违规报告；③ 合规的改进（OPS-227）；④ 合规的审计（OPS-273）。
- 边界：① 合规的分位（P50/P99）；② 分级（OPS-210）；③ 报告。

**答**：
```javascript
async function decisionSlaCompliance(period) {
  const decisions = await decisionChain(period);
  const byLevel = groupBy(decisions, d => d.level);
  const compliance = Object.fromEntries(Object.entries(byLevel).map(([lvl, list]) => {
    const delays = list.map(d => d.decidedAt - d.triggeredAt).sort((a, b) => a - b);
    const maxDelay = SLA_TIERS[lvl]?.maxDelay ?? Infinity;
    const p50 = quantile(delays, 0.5), p99 = quantile(delays, 0.99);   // 分位
    // 合规按分位判（边界①：合规的分位 P50/P99）——用 P99 判级，
    // 少量超时的长尾不判整级违规，但超限条数仍要报出来供定位
    const withinSla = p99 <= maxDelay;
    return [lvl, { p50, p99, samples: delays.length, maxDelay,
      withinSla,
      breaches: delays.filter(d => d > maxDelay).length }];   // 超限条数（长尾定位用，不参与判级）
  }));
  const violations = Object.entries(compliance)        // 分级约束（OPS-210）
    .filter(([, c]) => !c.withinSla).map(([level, c]) => ({ level, ...c }));
  await audit({ period, compliance, violations });     // 审计（OPS-273）
  return { compliance, violations, actions: violations.map(v => improvementItem(v)) };   // 改进（OPS-227）
}
```

**评分点**:
- 分位合规。
- 分级约束（OPS-210）。
- 改进项（OPS-227）。

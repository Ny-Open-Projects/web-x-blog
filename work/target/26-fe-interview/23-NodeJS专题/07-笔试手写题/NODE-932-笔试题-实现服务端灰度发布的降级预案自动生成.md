---
title: [NODE-932] 笔试题——实现降级预案自动生成（发布→预案卡片）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-932：手写预案生成

**需求与边界**：
- 需求：降级预案自动生成（OPS-217）——① 发布声明 → 预案卡片（依赖/降级策略——OPS-217 卡片三段）；② 预案与降级矩阵联动（OPS-329）；③ 预案的演练绑定（OPS-269）；④ 预案审计（OPS-220）。
- 边界：① 卡片的字段完整（症状/定位/处置/升级——OPS-217）；② 卡片的生成来源（发布计划声明——OPS-261）；③ 卡片的保鲜（演练绑定——OPS-311）。

**答**：
```javascript
function generateDegradeCards(release, degradationMatrix = {}) {
  return (release.dependencies ?? []).map(d => {       // 卡片的生成来源：发布计划里的依赖声明（OPS-261）
    const strategies = degradationMatrix[d.target]?.strategies ?? [];
    return {
      id: `card-${d.target}`,
      symptom: `${d.target} 故障时 ${release.app} 的表现`,
      locate: `breaker(${d.target}).state + fallback logs`,
      action: strategies,                             // 降级矩阵联动（OPS-329）
      // 降级矩阵里没有这个依赖：没有可执行的处置，必须直接升级，不能给一张空卡（卡片字段完整，OPS-217）
      escalate: strategies.length ? '10min 无效 → oncall-mgr' : '立即 → oncall-mgr',
      gap: !strategies.length,
      drill: bindDrill(d.target),                      // 演练绑定（OPS-269/OPS-311）
    };
  });
}
```

**评分点**:
- 卡片三段（症状/定位/处置/升级——OPS-217）。
- 降级矩阵联动（OPS-329）。
- 演练绑定（OPS-269/OPS-311）。
- 发布声明驱动（OPS-261）。

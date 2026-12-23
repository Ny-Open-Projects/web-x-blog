---
title: [SCN-501] 笔试题——实现场景 SLA 看板（多级聚合/达标率/P95 热力）？
date: 2026-11-20
categories: [场景实战]
tags: [前端面试, 笔试题, 场景实战]
type: 笔试题
---

## SCN-501：手写 SLA 看板：多级聚合（业务→功能→接口）、达标率、P95 热力

**需求与边界**：
- 输入：链路耗时流水；输出：SLA 达标看板。
- 边界要求：① 多级聚合（业务线→功能→接口钻取）；② 达标率（P95 ≤ SLA 的比例）+超限明细；③ P95 热力图（时段×接口——定位慢时段）；④ 预算对照（SCN-401 预算 vs 实测）。

**答**：
```javascript
function slaBoard(rows, { slas }) {            // rows: [{biz, feature, api, ms, ts}]
  const agg = (key, group) => {
    const p95 = quantile(group.map(r => r.ms), 0.95);
    const sla = slas[key];
    return {
      key,
      p50: quantile(group.map(r => r.ms), 0.5),
      p95,
      sla: sla ?? null,
      ok: sla == null ? null : p95 <= sla,     // SLA 缺失：不参与达标判定（不再 NaN 恒 false）
      count: group.length,
    };
  };
  const groups = (keyFn) => {                  // 显式返回 [key, rows]，不依赖 groupBy 的隐藏属性
    const m = new Map();
    for (const r of rows) {
      const k = keyFn(r);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
    return [...m.entries()].map(([k, g]) => agg(k, g));
  };
  const byBiz = groups(r => r.biz);            // 业务级
  const byFeature = groups(r => r.feature);    // 功能级（钻取）
  const heat = groups(r => `${hour(r.ts)}:${r.api}`); // P95 热力：时段(hour) × api 矩阵
  return {
    biz: sortBy(byBiz, 'p95').reverse(),       // 最慢置顶
    feature: byFeature, heat,
    breaches: rows.filter(r => slas[r.api] != null && r.ms > slas[r.api]).slice(0, 20),
  };
}
// 钻取：biz → feature → 超限明细行（trace 定位）；
// 预算对照：sla vs 实测 p95（偏差标红）。
```

**评分点**:
- 多级聚合钻取（业务→功能→明细 trace）。
- 达标率判定（P95 ≤ SLA）+ 超限明细可定位。
- P95 热力矩阵（时段×接口——定位慢时段）。
- 预算对照（偏差标红——SCN-401 闭环）。

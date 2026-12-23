---
title: [NODE-888] 笔试题——实现接口级 QPS 容量联动看板（水位+余量+扩容建议）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-888：手写容量看板

**需求与边界**：
- 需求：容量看板（NODE-647/NODE-765）——① 接口级 QPS 水位（当前/稳态容量/余量——NODE-647 模型）；② 压测基线（NODE-647 稳态）；③ 余量告警（<30% 扩容建议——NODE-834）；④ 大促预估联动（NODE-765）。
- 边界：① 稳态容量的时效（压测数据过期——NODE-647 重测周期）；② 水位分位（P99——NODE-647）；③ 建议的可执行（扩容清单——NODE-834）。

**答**：
```javascript
const STALE_DAYS = 90;                                  // 压测基线 90 天要重测（NODE-647）
async function capacityBoard(apis) {
  const rows = await Promise.all(apis.map(async (api) => {
    const [qps, p99, base] = await Promise.all([currentQps(api), currentP99(api), steadyCapacity(api)]);   // 压测稳态（NODE-647）：{ qps, testedAt }
    const ageDays = base?.testedAt ? (Date.now() - base.testedAt) / 86_400_000 : Infinity;
    const margin = base?.qps > 0 ? 1 - qps / base.qps : null;   // 没有压测基线就没有余量可算（null，不是 NaN / Infinity）
    return { api, qps, p99, steady: base?.qps ?? null, margin, stale: ageDays > STALE_DAYS,   // 水位分位 P99（NODE-647）
      suggest: margin != null && margin < 0.3 ? await scaleSuggest(api) : null };   // 余量 <30%：扩容建议（NODE-834）
  }));
  const campaign = await campaignCapacityPlan(apis);         // 大促预估（NODE-765）
  const staleRows = rows.filter(r => r.stale);
  return { rows: rows.sort(byMargin), campaign,
    note: staleRows.length ? `${staleRows.map(r => r.api).join('、')} 压测数据超 ${STALE_DAYS} 天——建议重测` : null };   // 压测时效
}
```

**评分点**:
- 水位/余量/告警（NODE-647/NODE-834）。
- 压测基线时效（90 天重测——NODE-647）。
- 大促预估联动（NODE-765）。
- 排序（余量最小优先）。

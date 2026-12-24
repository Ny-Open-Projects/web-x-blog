---
title: [AGT-450] 笔试题——实现成本看板聚合（多维切片+分位数+异常检测）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-450：手写成本聚合器：按功能/模型/用户切片、P50/P95、突增异常检测

**需求与边界**：
- 输入：用量流水（[{feature, model, userId, taskId, cost, tokens, ts}]）、维度选择；输出：聚合报表+异常告警。
- 边界要求：① 多维切片（功能/模型/用户/天）；② 分位数（P50/P95——长尾可见）；③ 环比突增检测（日成本环比 >2x 告警）；④ 重试浪费单列（retry 标记的成本）。

**答**：
```javascript
async function costReport(rows, { dims = ['feature', 'model'], day,
  prevDay, minSpikeCost = 1 } = {}) {
  const dayOf = (ts) => new Date(ts).toISOString().slice(0, 10);
  // 切片键：dims 可含 feature / model / userId / day（天维度按 ts 取日期）
  const slice = (r) => dims.map(d => d === 'day' ? dayOf(r.ts) : r[d]).join('/');
  const groupBy = (list, keyOf) => list.reduce((m, x) =>
    ((m[keyOf(x)] ??= []).push(x), m), {});
  const sum = (list, field) => list.reduce((s, x) => s + (x[field] ?? 0), 0);
  const quantile = (sorted, q) => {               // 线性插值分位数（入参需已升序）
    if (!sorted.length) return 0;
    const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };
  const sortBy = (list, field) => [...list].sort((a, b) => a[field] - b[field]);
  const groups = groupBy(rows, slice);
  const report = Object.entries(groups).map(([key, g]) => {
    const costs = g.map(x => x.cost).sort((a, b) => a - b);
    return {
      key,
      total: sum(g, 'cost'),
      p50: quantile(costs, 0.5), p95: quantile(costs, 0.95),
      taskCount: new Set(g.map(x => x.taskId)).size,
      tokens: sum(g, 'tokens'),
      retryWaste: sum(g.filter(x => x.retry), 'cost'),   // 重试浪费单列
    };
  });
  // 环比突增检测（按天总量，只看指定日；与昨日同切片对比）
  const daily = groupBy(rows.filter(r => dayOf(r.ts) === day), slice);
  const prev = (await prevDay(dims)) ?? {};
  const alerts = Object.entries(daily).map(([key, g]) => {
    const today = sum(g, 'cost');
    const yesterday = prev[key] ?? 0;
    // 绝对值小的时候不算：昨日为 0、或今日不足 minSpikeCost 的不告警
    return yesterday > 0 && today > yesterday * 2 && today >= minSpikeCost
      ? { key, today, yesterday,
          type: 'spike', ratio: today / yesterday }
      : null;
  }).filter(Boolean);
  return { report: sortBy(report, 'total').reverse(),
    alerts,
    topWaste: sortBy(report, 'retryWaste').reverse().slice(0, 5) };
}
// 报表视图：总成本榜 / P95 长尾榜 / 重试浪费榜 / 突增告警。
// prevDay(dims)：按同样的切片维度返回昨日各切片成本 { key: cost }。
```

**评分点**:
- 多维切片 + 分位数（P50/P95）+ 任务去重计数——长尾与结构性浪费可见。
- 环比 2x 突增告警（绝对值小的时候不算——有 yesterday>0 保护）。
- 重试浪费独立统计（retryWaste）与 Top 浪费榜——归因到可行动项。
- 报表按总成本排序输出（决策友好）。

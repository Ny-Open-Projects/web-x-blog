---
title: [NODE-790] 笔试题——实现服务端监控大屏数据聚合（值班视图）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-790：手写监控聚合

**需求与边界**：
- 需求：值班大屏数据层（NODE-647/NODE-704）——① 多源聚合（QPS/延迟/错误率/池水位/队列积压——NODE-704 诊断）；② 对比基线（同比昨天/同时段）；③ 告警联动（活跃告警 + 未认领）；④ 快速下钻（点击指标 → 明细——联动）。
- 边界：① 分钟级聚合（实时层——分级）；② 大屏数据缓存（30s）；③ 基线动态（同时段历史——OPS-304）。

**答**：
```javascript
const dashboardCache = new Map();                       // 边界②：大屏数据缓存 30s
const DASHBOARD_TTL = 30_000;
async function oncallDashboard(instanceIds) {
  const cacheKey = JSON.stringify(instanceIds ?? []);
  const cached = dashboardCache.get(cacheKey);
  if (cached && Date.now() - cached.at < DASHBOARD_TTL) return cached.data;   // 命中缓存直接返回
  const [qps, latency, errors, pools, queues, alerts] = await Promise.all([
    metrics.sum('http_requests', { window: '1m', by: 'instance' }),
    metrics.percentile('http_duration', { p: 99, window: '1m' }),
    metrics.rate('http_errors', { window: '5m' }),
    poolStatsAll(instanceIds),                        // NODE-726 池水位
    queueDepthsAll(),                                 // NODE-693 积压
    alertsStore.query({ state: 'FIRING', unclaimed: true }),   // 告警联动
  ]);
  const baseline = await dynamicBaseline(metrics, now());   // OPS-304 动态基线
  const data = {
    qps, latencyP99: latency, errorRate: errors,
    anomalies: diffVsBaseline({ qps, latency, errors }, baseline),   // 基线对比
    pools, queues, alerts,
    drill: (metric) => detailUrl(metric),              // 下钻链接
  };
  dashboardCache.set(cacheKey, { at: Date.now(), data });   // 写缓存（30s 内轮询不再打指标源）
  return data;
}
```

**评分点**:
- 多源并行聚合（单请求全貌——NODE-704 一键诊断）。
- 动态基线对比（OPS-304 同时段）。
- 告警联动（FIRING + 未认领——值班视图）。
- 下钻 URL（看板是排障入口）。

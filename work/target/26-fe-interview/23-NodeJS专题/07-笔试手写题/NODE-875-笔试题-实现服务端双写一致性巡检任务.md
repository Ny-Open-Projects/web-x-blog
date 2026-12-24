---
title: [NODE-875] 笔试题——实现双写一致性巡检任务（定时 + 分片 + 趋势）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-875：手写一致性巡检

**需求与边界**：
- 需求：双写巡检（NODE-793 常态化）——① 定时分片巡检（每小时分片——NODE-755 分片）；② 巡检幂等（断点——NODE-755）；③ 趋势看板（漂移率趋势——NODE-872）；④ 巡检发现 → 补偿联动（NODE-868）。
- 边界：① 巡检与业务隔离（低峰——NODE-764 窗口）；② 巡检深度（抽样 vs 全量——数据量决定）；③ 多表巡检的优先级（核心表优先——风险排序）。

**答**：
```javascript
const TABLES_PER_RUN = 3, LOW_PEAK = { from: 1, to: 6 };   // 每轮 3 表；只在低峰跑（巡检与业务隔离——NODE-764 窗口）
const patrol = { offset: 0 };                             // 断点（NODE-755）：下一轮从上一轮停下的表接着巡
async function patrolOnce(now = new Date()) {
  const hour = now.getHours();
  if (!(hour >= LOW_PEAK.from && hour < LOW_PEAK.to)) return { skipped: 'NOT_LOW_PEAK' };
  const results = [];
  for (let i = 0; i < Math.min(TABLES_PER_RUN, PRIORITY_TABLES.length); i++) {   // 核心表优先（风险排序）
    const t = PRIORITY_TABLES[patrol.offset % PRIORITY_TABLES.length];
    try {
      const r = await dualWriteDriftCheck(t, { sampleRate: tableSize(t) > 1e6 ? 0.01 : 1 });   // 深度自适应：大表抽样
      trend.record(t, r.rate);                           // 趋势（NODE-872）：没漂移也记，才看得出趋势
      if (r.drifted) {
        const causes = r.causes ?? classifyDrift(r.samples ?? []);   // 归因（NODE-872）：NODE-793 返回已带 causes；兜底输入须为 {oldVal,newVal,oldTs,newTs} 形态
        if (causes.autoFixable) await compensateAuto(r.samples, causes);   // 补偿联动（NODE-868）
        else await alert({ type: 'DRIFT_MANUAL', table: t });
        results.push({ table: t, rate: r.rate, drifted: true, autoFixable: causes.autoFixable });
      } else results.push({ table: t, rate: r.rate });
    } catch (e) { results.push({ table: t, error: String(e) }); }   // 一张表出错不拖累后面的
    patrol.offset++;                                     // 巡完一张才推进：中途挂了，下一轮从这张重来
  }
  return results;
}
function scheduleDriftPatrol(cron) { cron('0 */2 * * *', () => patrolOnce()); }
```

**评分点**:
- 定时分片 + 低峰隔离（NODE-755/NODE-764）。
- 深度自适应（抽样 vs 全量——数据量决定）。
- 归因 + 补偿联动（NODE-872/NODE-868）。
- 趋势看板（NODE-872）。

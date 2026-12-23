---
title: [NODE-919] 笔试题——实现降级路径定期探活（自动验证降级可用）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-919：手写降级探活

**需求与边界**：
- 需求：降级探活（SCN-890）——① 定时触发降级（合成流量——OPS-281 注入）；② 降级验证（降级响应正确——NODE-778 策略生效）；③ 恢复（验证后恢复正常——NODE-799 清理）；④ 探活失败告警（降级路径损坏——P0，SCN-890）。
- 边界：① 探活的范围（关键接口降级链——SCN-833）；② 探活的频率（每日——SCN-890）；③ 探活的标记（合成流量标记——NODE-717 不污染指标）。

**答**：
```javascript
// 探活一个接口：注入故障 → 验证降级 → 停止注入并验证恢复 → 清理
async function probeDegrade(api, { injector, call, report }) {
  const marker = syntheticTag();                       // 合成标记（NODE-717）：不污染真实指标
  let on = false;
  try {
    await injector.inject({ target: api.downstream, type: 'error', pct: 100,
      windowMs: 5000, observe: 'degrade-active' });    // 注入（OPS-281）：等生效再打流量
    on = true;
    const resp = await call(api, { headers: { 'x-synthetic': marker } });
    const degradedOk = !!(resp.degraded && strategyApplied(api, resp));   // 降级生效（NODE-778）
    if (!degradedOk) alert({ type: 'DEGRADE_PATH_BROKEN', api, level: 'block' });   // P0：降级路径损坏
    await injector.emergencyStop(); on = false;        // 先停止注入
    const back = await call(api, { headers: { 'x-synthetic': marker } });
    const recovered = !back.degraded;                  // 恢复：验证后恢复正常（NODE-799 清理）
    if (!recovered) alert({ type: 'DEGRADE_RECOVERY_FAIL', api, level: 'block' });
    report({ api, degradedOk, recovered });            // 报告
    return { degradedOk, recovered };
  } finally {
    if (on) await injector.emergencyStop();            // 探活中途出错也要把注入关掉，不能把 100% 报错留在下游
  }
}
function scheduleDegradeProbe(cron, criticalApis, deps) {
  return cron('0 4 * * *', async () => {               // 每日（SCN-890）
    for (const api of criticalApis()) await probeDegrade(api, deps);   // 关键接口降级链（SCN-833）
  });
}
```

**评分点**:
- 每日自动探活（SCN-890）。
- 合成标记（不污染指标——NODE-717）。
- 降级失效 P0 告警（SCN-890/OPS-229）。
- 注入器联动（OPS-281）。

---
title: [NODE-883] 笔试题——实现发布演练脚本生成（故障模式→演练场景）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-883：手写演练脚本

**需求与边界**：
- 需求：演练脚本生成（OPS-281/OPS-269）——① 故障模式枚举（OPS-281 注入库）；② 场景生成（故障 → 注入参数 → 断言——OPS-269 runbook）；③ 演练覆盖度（OPS-279）；④ 脚本与预案一致性（OPS-311）。
- 边界：① 注入参数的边界（影响范围限定——预发/灰度小流量）；② 演练的自动执行（CI 定时——OPS-269）；③ 生成脚本的人工审核（演练安全——不自动执行未审核脚本）。

**答**：
```javascript
function generateDrillScripts(failureModes, playbooks) {
  const scripts = []; const gaps = [];
  for (const mode of failureModes) {
    if (!playbooks[mode.id]) { gaps.push(mode.id); continue; }   // 没有预案的故障模式出不了脚本：一致性缺口，别硬生成空步骤的演练（OPS-311）
    scripts.push({
      name: `drill-${mode.id}`,
      inject: injectionFor(mode),                        // 注入参数（OPS-281）
      steps: fromPlaybook(playbooks[mode.id]),           // 预案同源（OPS-311）
      assert: { fallbackWithin: '5min', notifyFired: true },
      scope: { env: 'staging', pct: 10 },                // 范围限定：预发 + 小流量（安全边界）
      reviewed: false,                                   // 人工审核标记（不自动执行）
    });
  }
  return { scripts, coverage: scripts.length / failureModes.length, gaps };   // 演练覆盖度（OPS-279）
}
// CI 定时执行：只跑审核过的脚本，逐个跑、等结果（OPS-269）
function scheduleDrills(cron, getDrills) {
  cron('0 3 * * 6', async () => {
    const results = [];
    for (const d of (await getDrills()).filter(d => d.reviewed)) results.push({ name: d.name, ...(await runDrill(d)) });
    return results;
  });
}
```

**评分点**:
- 故障模式 → 演练场景（OPS-281 注入库）。
- 预案同源 + 一致性（OPS-311）。
- 范围限定（预发/小流量——安全边界）。
- 人工审核 + CI 定时（OPS-269）。

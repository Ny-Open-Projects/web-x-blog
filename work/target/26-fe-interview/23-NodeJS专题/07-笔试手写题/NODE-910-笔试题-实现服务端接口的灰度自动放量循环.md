---
title: [NODE-910] 笔试题——实现灰度自动放量循环（分档+观察+判定）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-910：手写放量循环

**需求与边界**：
- 需求：自动放量（OPS-242）——① 分档推进（1→5→25→50→100——OPS-204）；② 每档观察窗（OPS-242）；③ 判定（硬指标自动——OPS-239）；④ 中断条件（熔断/告警——OPS-222）。
- 边界：① 自动上限 25%（OPS-242）；② 观察窗的业务周期（OPS-268 周期覆盖）；③ 循环的事件审计（OPS-273）。

**答**：
```javascript
const STAGES = [1, 5, 25, 50, 100], AUTO_LIMIT = 25;   // 自动上限 25%（OPS-242）
async function autoRamp(release, { current = 0 } = {}) {
  let lastStage = current, failedAt = null;            // 从当前档位接着放：重复调用不会把流量打回 1%
  for (const stage of STAGES.filter(s => s > current)) {
    if (stage > AUTO_LIMIT) await requireHuman(stage);   // 超过自动上限：必须有人批准（拒绝会让这里抛出）
    await setGray(stage);                              // 推进（OPS-292）
    // 观察窗（OPS-242）；进大流量档之前先覆盖一个完整业务周期（OPS-268）
    const ok = await observeWindow(release, { window: dwell(stage), coverCycle: stage >= 25 });
    audit({ stage, verdict: ok });                     // 循环的事件审计（OPS-273）：成败都记
    if (!ok) { failedAt = stage; await circuitBreak(release); break; }   // 中断（OPS-222）
    lastStage = stage;
  }
  return { completed: failedAt === null, lastStage, failedAt };
}
```

**评分点**:
- 分档推进 + 观察窗（OPS-242）。
- 自动上限 25%（OPS-242）。
- 周期覆盖（OPS-268）。
- 中断（熔断——OPS-222）+ 审计（OPS-273）。

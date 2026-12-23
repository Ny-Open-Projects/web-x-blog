---
title: [NODE-793] 笔试题——实现灰度期数据兼容性自检（双写漂移检测）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-793：手写兼容自检

**需求与边界**：
- 需求：灰度数据兼容（OPS-331/OPS-205）——① 双写漂移检测（新旧字段一致性——OPS-331 phase1）；② 旧版本读新数据验证（降级读路径实测——OPS-277）；③ 漂移率阈值告警（>0.1% 阻断 contract 阶段——OPS-331 门禁）；④ 自动修复（可自动修的漂移——补偿任务）。
- 边界：① 抽样校验的成本（1% 抽样——OPS-331）；② 漂移原因分类（双写 bug/并发覆盖——归因不同修复不同）；③ 漂移持续时长的熔断（漂移不收敛 → 暂停迁移——兜底）。

**答**：
```javascript
async function dualWriteDriftCheck(table, { sampleRate = 0.01, tolerance = 0.001 } = {}) {
  const rows = await db.sampleRows(table, sampleRate);   // 抽样（OPS-331）
  const drifts = rows.filter(r => r.oldField !== transform(r.newField));   // 一致性比对
  const rate = rows.length ? drifts.length / rows.length : 0;   // 没抽到行：0，不是 NaN
  if (rate > tolerance) {
    await alert({ type: 'DUAL_WRITE_DRIFT', rate, samples: drifts.slice(0, 5) });
    await pauseContractPhase(table);                    // 漂移不收敛 → 暂停 contract
    await scheduleAutoFix(drifts.filter(d => d.fixable));   // 自动补偿（可修的）
    return { drifted: true, rate, causes: classifyDrift(drifts) };   // 归因（双写bug/并发覆盖）
  }
  return { drifted: false, rate };
}
// 灰度自检：漂移检测 + 旧版本读新数据实测（OPS-277）——拿抽样行让旧版本代码真读一遍（schema 之外的逻辑兼容）
async function compatSelfCheck(table, opts = {}) {
  const drift = await dualWriteDriftCheck(table, opts);
  await oldVersionReadWrite(await db.sampleRows(table, opts.sampleRate ?? 0.01));
  return drift;
}
```

**评分点**:
- 抽样漂移检测 + 阈值阻断 contract（OPS-331 门禁）。
- 旧版本实测（schema 外的逻辑兼容——OPS-277）。
- 自动补偿（可修漂移——OPS-259 边界）。
- 漂移归因分类（双写 bug/并发覆盖——修复路径不同）。

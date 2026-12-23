---
title: [NODE-898] 笔试题——实现数据修复任务编排器（修复链 + 幂等 + 审计）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-898：手写数据修复

**需求与边界**：
- 需求：数据修复编排（OPS-227）——① 修复链声明（依赖顺序——NODE-740 DAG）；② 修复幂等（idemKey——NODE-655）；③ 修复的审计与回滚（down 脚本——NODE-766）；④ 修复的风险分级（金额大走人工——SCN-868）。
- 边界：① 修复的前置校验（修复前的状态确认——OPS-259）；② 修复的 dry-run（先试后跑——SCN-898）；③ 修复任务的超时与孤儿（NODE-787）。

**答**：
```javascript
// 超时的步骤视为孤儿：到点没结束就抛错，不让它挂着（NODE-787）
const withTimeout = (p, ms, name) => Promise.race([p,
  new Promise((_, reject) => setTimeout(() => reject(new Error(`TIMEOUT: ${name}`)), ms))]);
class RepairOrchestrator {
  // 高风险修复（金额大）必须先有人工审批（SCN-868）
  async run(repair, { approved = false, stepTimeoutMs = 60_000 } = {}) {
    if (riskOf(repair) === 'high' && !approved) return { needApproval: true, risk: 'high' };
    await assertPrecondition(repair);                  // 前置校验（OPS-259）
    const dryRun = await dryRunRepair(repair);         // dry-run（SCN-898）
    if (!dryRun.ok) return { blocked: dryRun.issues };
    const done = []; let error = null;
    try {
      for (const step of repair.steps) {               // 修复链（NODE-740 DAG）
        const claimed = await claimStep(repair.id, step.name);   // 幂等 claim（NODE-787）
        if (!claimed) continue;                        // 已被别人领走或已完成：跳过
        await withTimeout(step.exec({ dryRunResult: dryRun }), stepTimeoutMs, step.name);
        await markDone(repair.id, step.name);
        done.push(step.name);
      }
      return { done };
    } catch (e) { error = String(e); await repair.down?.(repair); throw e; }   // down 脚本（NODE-766）
    finally { audit({ repair: repair.id, steps: repair.steps.length, done, error }); }   // 审计（OPS-220）：成败都记
  }
}
```

**评分点**:
- dry-run 先行（SCN-898）。
- 修复链 claim 幂等（NODE-787/NODE-655）。
- down 脚本（NODE-766 回滚）。
- 风险分级 + 审计（SCN-868/OPS-220）。

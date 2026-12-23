---
title: [NODE-926] 笔试题——实现灰度回滚执行器（入口+数据+配置+通知）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-926：手写多维回滚

**需求与边界**：
- 需求：多维回滚（OPS-227/OPS-251）——① 入口回滚（OPS-251 切入口）；② 数据回滚（兼容验证）；③ 配置回滚（快照——OPS-228）；④ 通知回滚（依赖方——OPS-245）；⑤ 全链审计（OPS-273）。
- 边界：① 多维的顺序（入口→数据→配置→通知——OPS-227 善后链）；② 回滚的幂等（NODE-655）；③ 回滚的演练（OPS-215）。

**答**：
```javascript
async function multidimRollback(release, reason) {
  if (release.rollbackDone) return release.rollbackResult;   // 回滚的幂等（NODE-655）：重复调用直接返回上次结果
  let outcome;
  try {
    // 多维的顺序（OPS-227 善后链）：入口 → 数据 → 配置 → 通知
    await switchEntry(release.prev);                     // ① 入口（OPS-251 切入口）
    const dataOk = await verifyRollbackData(release.canaryWrites, release.stable);   // ② 数据
    await rollbackConfig(release.configSnapshot);        // ③ 配置（OPS-228 快照）
    await notifyRollback(release.dependents, { reason });   // ④ 通知依赖方（OPS-245）
    const recovered = await waitForMetricRecovery(10 * 60_000);   // ⑤ 指标恢复（OPS-227）
    if (!dataOk) outcome = { action: 'DATA_INCOMPATIBLE', dataOk, recovered };   // 数据验证阻塞善后：先修数据
    else if (!recovered) outcome = { action: 'ROOT_CAUSE_NOT_RELEASE', dataOk, recovered };
    else { await postRollbackChain(release); outcome = { action: 'ROLLED_BACK', dataOk, recovered }; }   // 善后五步（OPS-227）
    release.rollbackDone = true; release.rollbackResult = outcome;
    return outcome;
  } finally { audit({ release: release.id, reason, ...outcome }); }   // ⑤ 全链审计（OPS-273）：中途抛错也要记
}
```

**评分点**:
- 四维回滚顺序（入口→数据→配置→通知——OPS-227）。
- 数据验证阻塞善后。
- 指标恢复验证（OPS-227）。
- 全链审计（OPS-273）。

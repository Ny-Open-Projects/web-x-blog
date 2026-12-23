---
title: [NODE-921] 笔试题——实现灰度发布全流程控制台（端到端闭环）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-921：手写全流程控制台

**需求与边界**：
- 需求：灰度全流程（灰度发布全流程控制台）——① 准入（门禁+配置+依赖——SCN-OPS-859/886/917）；② 放行（影子→灰度→全量——SCN-OPS-236/910）；③ 观测（哨兵+看板+决策闭环——SCN-NODE-798/858/876）；④ 应急（熔断→摘流→回滚——SCN-NODE-828/820/833）；⑤ 善后（清理+验证+报告——SCN-OPS-227/913/897）。
- 边界：① 各环节复用前文实现（编号引用）；② 控制台只编排（SCN-OPS-333 原则）；③ NODE 能力地图收束（721~920 索引）。

**答**：
```javascript
async function grayReleaseConsole(release) {
  // ① 准入（SCN-OPS-859/886/917）：三关都过才往下走；控制台只编排，各环节复用前文实现（SCN-OPS-333）
  const [admission, config, deps] = await Promise.all([releaseGates(release), configSyncCheck(release), canaryDepsCheck(release)]);
  if (admission.blocked || config.blocked || !deps.ready)
    return { stage: 'admission', blocked: true, reasons: { admission, config, deps } };
  // ② 放行（SCN-OPS-236/910）：影子验证没过就不放量，放量被熔断就停
  const shadow = await shadowVerify(release);          // 影子（SCN-OPS-236）
  if (!shadow.passed) return { stage: 'shadow', blocked: true, admission, shadow };
  const ramp = await autoRamp(release);                // 放量循环（SCN-NODE-910）
  if (!ramp.completed) return { stage: 'ramp', blocked: true, admission, shadow, ramp };
  // ③ 观测（SCN-NODE-798/858/876）
  const sentinel = canarySentinel(release);            // 哨兵（SCN-NODE-798）
  const board = await grayDashboard(release);          // 看板（SCN-OPS-858）
  // ④ 应急（SCN-NODE-828/820/833）
  const emergency = { breaker: CircuitBreaker, unroute: unrouteUnhealthy, rollback: AutoRollbackExecutor };
  // ⑤ 善后（SCN-OPS-227/913/832/897）
  const aftermath = { cleanup: postReleaseCleanup, dataVerify: verifyRollbackData,
    report: releaseRegressionReport };
  return { admission, shadow, ramp, board, sentinel, emergency, aftermath,
    map: NODE_MAP };                                   // 能力地图
}
const NODE_MAP = {   // 721~920 全链索引
  runtime: ['721-eld', '722-graceful', '723-gc', '724-worker', '725-backpressure', '726-pool', '727-cache'],
  bff: ['728-deadline', '729-aggregate', '730-als', '740-dag', '801-protocol', '813-dag'],
  release: ['776-route', '798-sentinel', '820-unroute', '833-rollback', '910-ramp', '921-console'],
};
```

**评分点**:
- 五阶段闭环（准入/放行/观测/应急/善后）全链引用编号。
- 控制台只编排（SCN-OPS-333）。
- NODE 能力地图收束（721~920）。

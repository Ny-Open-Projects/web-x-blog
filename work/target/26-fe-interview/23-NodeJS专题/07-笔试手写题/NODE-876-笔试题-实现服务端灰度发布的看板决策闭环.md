---
title: [NODE-876] 笔试题——实现灰度决策闭环（看板→决策→执行→验证）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-876：手写决策闭环

**需求与边界**：
- 需求：灰度决策闭环（OPS-242）——① 看板 → 决策建议；② 决策执行（放量/熔断/降档——OPS-292 状态机）；③ 执行验证（放行后指标复核——NODE-798）；④ 决策审计（OPS-273）。
- 边界：① 决策的自动化边界（≤25% 自动——OPS-242）；② 决策的依据留存（OPS-273 计划快照）；③ 闭环的时效（10 分钟观察窗——OPS-242）。

**答**：
```javascript
const AUTO_RAMP_LIMIT = 25, STAGES = [1, 5, 25, 50, 100], OBSERVE_MS = 10 * 60_000;
async function grayDecisionLoop(release, { maxRounds = 12 } = {}) {   // 闭环最多观察 12 轮：迟迟不就绪就交给人，不无限等
  const nextStage = (cur) => STAGES.find((s) => s > cur) ?? 100;
  for (let round = 0; release.stage < 100; round++) {
    const board = await grayBoard(release);              // 看板
    if (Object.values(board.verdicts).some((v) => v !== 'OK')) {   // 指标不合格：摘流（NODE-820）
      await unroute(release);
      await audit({ stage: release.stage, decision: 'UNROUTE', basis: board.verdicts });   // 决策审计（OPS-273）
      return { decision: 'UNROUTE', stage: release.stage };
    }
    const target = nextStage(release.stage);
    let decision = 'WAIT';                               // 没就绪：只观察，不动
    if (board.ready && target <= AUTO_RAMP_LIMIT) {      // 自动放量（OPS-242 上限）
      await grayFSM.advance({ by: 'auto', to: target, basis: board.verdicts }); decision = 'AUTO_RAMP';
    } else if (board.ready) {                            // >25%：交给人来放（OPS-242）
      await requireHumanRamp(release, board); decision = 'HUMAN_RAMP';
    }
    await audit({ stage: release.stage, decision, basis: board.verdicts, round });   // 决策审计 + 依据留存（计划快照——OPS-273）
    if (decision === 'HUMAN_RAMP') return { decision, stage: release.stage };
    if (release.stage >= 100) break;
    if (round + 1 >= maxRounds) return { decision: 'WAIT_TIMEOUT', stage: release.stage };
    await observe(OBSERVE_MS);                           // 观察窗（OPS-242）：放行后的指标在下一轮看板里复核（NODE-798）
  }
  return { decision: 'DONE', stage: release.stage };
}
```

**评分点**:
- 看板→决策→执行→验证闭环（OPS-242）。
- 自动放量 ≤25% 上限（OPS-242）。
- 观察窗 + 决策审计（OPS-273）。
- 摘流联动（NODE-820）。

---
title: [NODE-986] 笔试题——实现 SLA 容量弹性验证（压测验证 SLA 承诺）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-986：手写弹性验证

**需求与边界**：
- 需求：SLA 弹性验证（NODE-647/NODE-986）——① SLA 承诺的压测验证（SLA QPS 下延迟达标——NODE-647 稳态）；② 弹性伸缩验证（扩容后的 SLA 维持——NODE-834）；③ 验证的定期（NODE-647 重测周期）；④ 验证失败的处理（SLA 修正或扩容）。
- 边界：① 压测的标记（NODE-717 影子）；② 验证的分位；③ 验证的审计（OPS-273）。

**答**：
```javascript
async function slaCapacityVerify(sla) {
  const result = await loadTest({ targetQps: slaQps(sla),
    marker: 'shadow', assert: { p99: sla.latencyP99, errorRate: sla.errorRate } });   // 压测验证（NODE-647/NODE-717）
  let outcome = result.pass ? 'PASS' : 'FAIL', proposal = null;
  if (!result.pass) {
    const elastic = await scaleVerify(sla, { targetQps: slaQps(sla) });   // 弹性验证（NODE-834）：扩容后在承诺 QPS 下再压一遍
    if (elastic.pass) outcome = 'PASS_AFTER_SCALE';
    else proposal = await proposeSlaChange(sla, { to: elastic.measuredQps });   // 扩了也撑不住：按实测值提 SLA 修正
  }
  await audit({ sla: sla.id, outcome, proposal });      // 审计（OPS-273）
  return { ...result, outcome, proposal };
}
// 定期重测（NODE-647 重测周期）
function scheduleCapacityVerify(sla, cron) { return cron('0 4 * * 0', () => slaCapacityVerify(sla)); }
```

**评分点**:
- SLA 压测验证（NODE-647/NODE-717）。
- 弹性伸缩验证（NODE-834）。
- SLA 修正提案。

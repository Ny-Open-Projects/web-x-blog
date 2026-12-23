---
title: [NODE-984] 笔试题——实现 SLA 与容量联动（承诺与实际的动态对齐）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-984：手写 SLA 容量联动

**需求与边界**：
- 需求：SLA 容量联动——① 容量变化 → SLA 评估（扩缩容后 SLA 重估——NODE-834）；② SLA 变化 → 容量要求；③ 联动的巡检；④ 联动的审计（OPS-273）。
- 边界：① 容量数据源（NODE-765）；② SLA 变更流程；③ 联动的告警。

**答**：
```javascript
// 容量变了 → 重估 SLA（NODE-834）：扩缩容后承诺的 QPS 还撑不撑得住
function installSlaCapacityLink(scaleEvents, slaEvents) {
  scaleEvents.on('scaled', async (svc, newInstanceCount) => {
    const sla = slaOf(svc);
    if (!sla) return;
    const newCap = instanceCapacity(newInstanceCount);   // NODE-765
    const required = slaQps(sla);
    if (newCap < required) {
      await alert({ type: 'SLA_AT_RISK', svc, newCap, required,
        fix: '扩容或降级 SLA（流程）' });    // 联动
      await proposeSlaChange(svc, { to: newCap });       // SLA 变更提案
    }
    await audit({ svc, newInstanceCount, newCap, required, atRisk: newCap < required });   // 联动的审计（OPS-273）
  });
  // SLA 变了 → 反推容量要求：承诺调高而容量不够，提扩容
  slaEvents.on('changed', async (sla) => {
    const required = slaQps(sla);
    const cap = await capacityFor(sla.service);
    if (cap < required) {
      await alert({ type: 'CAPACITY_BEHIND_SLA', service: sla.service, cap, required, fix: `扩容至 ${required} QPS` });
      await proposeScaleUp(sla.service, { toQps: required });
    }
    await audit({ service: sla.service, cap, required });
  });
}
```

**评分点**:
- 容量变化 → SLA 重估（NODE-834/NODE-765）。
- SLA 变更提案。
- 告警。

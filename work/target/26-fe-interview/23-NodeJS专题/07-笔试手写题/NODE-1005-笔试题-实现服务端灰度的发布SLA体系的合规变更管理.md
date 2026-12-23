---
title: [NODE-1005] 笔试题——实现 SLA 合规变更管理（SLA 变更的合规审查）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1005：手写合规变更

**需求与边界**：
- 需求：合规变更——① SLA 变更的合规审查（数据保护/合同条款——OPS-289 审计）；② 变更的通知（合同方——OPS-245）；③ 变更的审计（OPS-273）；④ 变更的双跑。
- 边界：① 合规的审查项（OPS-289）；② 变更的权限（OPS-253）；③ 变更的归档（OPS-248）。

**答**：
```javascript
async function slaComplianceChange(consumer, newSla) {
  const oldSla = await slaOf(consumer);                // 现行 SLA：双跑要新旧各一份
  const compliance = await complianceReview(newSla, { checks: ['gdpr', 'contract-terms'] });   // 合规审查（OPS-289）
  if (!compliance.ok) return { blocked: compliance.issues };
  const approvals = await requireApprovals(['legal', 'owner']);   // 权限（OPS-253）
  await dualRun(consumer, { oldSla, newSla, duration: '14d' });   // 双跑
  await notify({ to: consumer.contractParty, payload: { newSla } });   // 通知（OPS-245）
  await archiveSlaChange({ consumer, newSla, approvals });   // 归档（OPS-248）
  audit({ consumer, change: 'sla' });                  // 审计（OPS-273）
}
```

**评分点**:
- 合规审查（GDPR/合同——OPS-289）。
- 权限 + 通知 + 归档（OPS-253/OPS-245/OPS-248）。
- 双跑。

---
title: [NODE-952] 笔试题——实现多服务发布审批流（组合审批路由）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-952：手写组合审批

**需求与边界**：
- 需求：组合审批（OPS-241）——① 组合审批路由（多服务发布——风险）；② 代理与升级（OPS-241）；③ 审批摘要（OPS-241）；④ 审批的审计（OPS-220）。
- 边界：① 组合审批的级别（组合风险）；② 审批人的冲突检测（OPS-253 自批）；③ 审批的时效（OPS-241）。

**答**：
```javascript
async function comboApprovalFlow(plans) {
  if (!plans.length) return { flow: [], risk: null };
  const comboRisk = await comboRiskAssessment(plans);   // 组合风险
  const nodes = APPROVAL_TEMPLATES[comboRisk.level] ?? APPROVAL_TEMPLATES.normal;   // 风险分级路由（OPS-241）：没配的等级按常规走
  const brief = await comboBrief(plans);                // 摘要（OPS-241）
  const authors = new Set(plans.map(p => p.by));
  const flow = [];
  for (const n of nodes) {
    let role = n.role;
    let approvers = (await activeMembers(n.role)).filter(u => !authors.has(u));   // 自批防御（OPS-253）：发布人不能批自己的发布
    if (!approvers.length) {                           // 这个角色的人全是发布人：往上报给上一级
      role = n.escalateTo;
      approvers = (await activeMembers(n.escalateTo)).filter(u => !authors.has(u));
    }
    flow.push({ role, approvers, brief, timeout: n.timeout, escalate: n.escalateTo });   // 审批时效（OPS-241）
  }
  await audit({ combo: plans.map(p => p.app), flow });  // 审计（OPS-220）
  return { flow, risk: comboRisk.level };
}
```

**评分点**:
- 组合风险路由。
- 自批防御 + 摘要（OPS-253/OPS-241）。
- 超时升级（OPS-241）。
- 审计（OPS-220）。

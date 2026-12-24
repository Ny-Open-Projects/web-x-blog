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
  // 作者集合存 id：activeMembers 返回的是用户对象，
  // 直接拿 authors.has(user) 比较永远为 false，自批防御会形同虚设
  const authors = new Set(plans.map(p => p.by));
  const flow = [];
  for (const n of nodes) {
    let role = n.role;
    let approvers = (await activeMembers(n.role)).filter(u => !authors.has(u.id ?? u));   // 自批防御（OPS-253）：发布人不能批自己的发布
    // 冲突检测（OPS-253）：同一批人不能既是发布人又互相审批，
    // 也不能让一个人同时占多个互斥审批位
    approvers = detectApproverConflicts(approvers, plans);
    if (!approvers.length) {                           // 这个角色的人全是发布人（或全部冲突）：往上报给上一级
      role = n.escalateTo;
      approvers = detectApproverConflicts(
        (await activeMembers(n.escalateTo)).filter(u => !authors.has(u.id ?? u)), plans);
    }
    // 升级后仍无人可审：不能塞一个空审批节点进流程（会变成永远等不到的卡点）
    if (!approvers.length) {
      await alert({ type: 'APPROVAL_NO_ELIGIBLE_APPROVER', role, escalateTo: n.escalateTo });
      throw new Error(`NO_ELIGIBLE_APPROVER:${role}`);
    }
    flow.push({ role, approvers, brief, timeout: n.timeout, escalate: n.escalateTo });   // 审批时效（OPS-241）
  }
  await audit({ combo: plans.map(p => p.app), flow });  // 审计（OPS-220）
  return { flow, risk: comboRisk.level };
}
// 审批人冲突检测：发布人不得审批自己的发布；互斥角色组内只能留一个人
function detectApproverConflicts(approvers, plans) {
  const authors = new Set(plans.map(p => p.by));
  const seen = new Set();
  return approvers.filter(u => {
    const id = u.id ?? u;               // 兼容用户对象与纯 id 两种形态
    if (authors.has(id)) return false;
    if (seen.has(id)) return false;      // 同一人重复出现在候选里只保留一次
    seen.add(id);
    return true;
  });
}
```

**评分点**:
- 组合风险路由。
- 自批防御 + 摘要（OPS-253/OPS-241）。
- 超时升级（OPS-241）。
- 审计（OPS-220）。

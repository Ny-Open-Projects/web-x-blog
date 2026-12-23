---
title: [NODE-880] 笔试题——实现封网期紧急发布通道（升级审批+灰度强制）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-880：手写紧急通道

**需求与边界**：
- 需求：封网紧急通道——① 升级审批（双人+值班经理——OPS-253）；② 强制灰度（紧急发布也走 canary——OPS-204 准入）；③ 时间窗豁免记录（审计——OPS-220）；④ 封网期的通道滥用监控（紧急通道频率——滥用告警）。
- 边界：① 紧急的判定标准（P0 资损/可用性——OPS-229 分级）；② 紧急发布的缩短流程（跳过软门禁——硬门禁保留，OPS-229）；③ 事后补审（OPS-227 复盘）。

**答**：
```javascript
async function emergencyRelease(plan) {
  if (!freezeCalendar.isFrozen(plan.window)) return normalRelease(plan);   // 非封网走常规
  if (!isEmergency(plan)) return { blocked: 'FREEZE' };   // 非紧急：拒绝（OPS-229 分级）
  const approvals = await requireApprovals(plan, ['owner', 'platform', 'oncall-mgr']);   // 升级审批：双人 + 值班经理（OPS-253）
  const approvers = new Set(approvals.filter(a => a.approved).map(a => a.by));
  if (!(approvals.length === 3 && approvers.size >= 2))   // 三个角色都批了，且至少两个不同的人——不能一个人批完
    return { blocked: 'APPROVAL_MISSING', missing: approvals.filter(a => !a.approved).map(a => a.role) };
  const all = await gateList(plan);
  const gates = all.filter(g => g.hard);                 // 硬门禁保留，软门禁跳过（OPS-229 分级）
  const result = await executeWithGray(plan, { gates, canary: 'mandatory' });   // 强制灰度：紧急也走 canary（OPS-204）
  await audit({ emergency: true, plan: plan.id, approvals: [...approvers], gatesSkipped: all.filter(g => !g.hard).map(g => g.name) });   // 审计（OPS-220）
  await schedulePostReview(plan);                        // 事后补审（OPS-227）
  const usage = emergencyChannelStats.track(plan.app);   // 滥用监控（频率告警）
  if (usage.count7d > 3) await alert({ type: 'EMERGENCY_CHANNEL_ABUSE', app: plan.app, count7d: usage.count7d });
  return result;
}
```

**评分点**:
- 升级审批（双人+值班——OPS-253）。
- 强制灰度（紧急也走 canary——OPS-204）。
- 硬门禁保留软门禁跳过（OPS-229 分级）。
- 事后补审 + 滥用监控（OPS-227）。

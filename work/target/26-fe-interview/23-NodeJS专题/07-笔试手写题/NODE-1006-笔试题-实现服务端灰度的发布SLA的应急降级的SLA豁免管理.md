---
title: [NODE-1006] 笔试题——实现应急降级 SLA 豁免管理（豁免的审批与追溯）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1006：手写 SLA 豁免

**需求与边界**：
- 需求：SLA 豁免管理（OPS-229）——① 豁免的申请（应急降级）；② 豁免的审批（OPS-229）；③ 豁免的追溯（OPS-248）；④ 豁免的统计（豁免率——OPS-289）。
- 边界：① 豁免的边界（OPS-229 分级）；② 豁免的过期（OPS-229）；③ 豁免的审计（OPS-273）。

**答**：
```javascript
async function slaExemptionRequest(degradation, sla) {
  const exempt = degradationMatrix[degradation.type]?.slaExempt;   // OPS-329 声明
  if (exempt) return { exempt: true, auto: true };     // 声明豁免自动生效
  const approved = await requireApprovals(['owner', 'sla-team']);   // 审批（OPS-229）
  // 审批没过就不能有豁免：否则记了豁免、审了计、还计入豁免率，
  // 等于没审批就把应急降级的责任豁免掉
  if (!approved) {
    audit({ exempt: false, approved, degradation, sla });   // 拒绝也要留痕（OPS-273）
    return { exempt: false, approved: false };
  }
  await recordExemption({ degradation, sla, approved, expiresAt: inHours(24) });   // 过期（OPS-229）
  audit({ exempt: true, approved });                   // 审计（OPS-273）
  exemptionRate.track(sla);                            // 豁免率（OPS-289）
  return { exempt: true, approved };
}
```

**评分点**:
- 声明豁免自动生效 + 审批豁免（OPS-329/OPS-229）。
- 豁免过期 + 审计（OPS-229/OPS-273）。
- 豁免率监控（OPS-289）。

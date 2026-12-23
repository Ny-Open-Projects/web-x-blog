---
title: [NODE-995] 笔试题——实现租户 SLA 报告（分层报告生成）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-995：手写租户报告

**需求与边界**：
- 需求：租户报告——① 分层报告生成（快照）；② 分层报告的权限；③ 报告的归档（OPS-248）；④ 报告的分发。
- 边界：① 分层的口径；② 报告的可复核（OPS-284）；③ 报告的摘要。

**答**：
```javascript
// 分层报告：每个租户按所在层的模板出
async function generateTierReports(range) {
  const sent = [];
  for (const tier of Object.keys(TENANT_TIERS)) {
    for (const t of tenantsOf(tier)) {
      try {
        const snap = await snapshotData(t, { range });  // 快照
        const pdf = await renderReport(snap, { template: `sla-${tier}`,   // 分层模板
          audience: boardACL(t) });                     // 权限
        await send({ to: t.ownerRole, attach: pdf, summary: summaryOf(snap),   // 分发 + 摘要（见 SCN-708）
          meta: { dataRev: snap.id, calVer: snap.calVer } });   // 可复核（OPS-284）
        await archiveReport(pdf, snap);                 // 归档（OPS-248）
        sent.push({ tenant: t.id, tier, dataRev: snap.id });
      } catch (e) {                                     // 一个租户出错不拖累别的租户
        await alert({ type: 'TIER_REPORT_FAILED', tenant: t.id, tier, error: String(e) });
      }
    }
  }
  return sent;
}
function scheduleTierReports(schedule) { schedule('0 9 1 * *', () => generateTierReports(lastMonth())); }
```

**评分点**:
- 分层模板 + 快照。
- 权限 + 归档（OPS-248）。
- 分发。

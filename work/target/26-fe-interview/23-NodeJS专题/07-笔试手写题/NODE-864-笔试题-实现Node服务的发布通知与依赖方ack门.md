---
title: [NODE-864] 笔试题——实现发布通知与 ack 门（未确认阻断）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-864：手写通知 ack 门

**需求与边界**：
- 需求：发布通知 ack（OPS-245/OPS-303）——① 依赖方识别（API 变更的消费方——OPS-303）；② ack 门（未确认阻断发布——OPS-245）；③ ack 超时升级（OPS-303）；④ 通知降噪（OPS-320）。
- 边界：① ack 的责任路由（依赖方的对接人——OPS-241 角色路由）；② ack 的豁免（紧急发布豁免——OPS-229）；③ ack 记录审计（OPS-220）。

**答**：
```javascript
const ESCALATE_AFTER_MS = 24 * 60 * 60_000;
const notified = new Map();                              // 对接人 → 首次通知时间（同一对接人只发一条——OPS-320 降噪）
const escalated = new Set();
async function preReleaseNotify(plan) {
  const dependents = await dependentsOf(plan.app);     // 依赖方（OPS-303）
  const needAck = dependents.filter(d => apiChanged(plan, d));
  const unacked = needAck.filter(d => !acked(plan.id, d));
  const byOwner = new Map();
  for (const d of unacked) (byOwner.get(d.ownerRole) ?? byOwner.set(d.ownerRole, []).get(d.ownerRole)).push(d);
  for (const [owner, ds] of byOwner) {
    const sentAt = notified.get(owner);
    if (sentAt == null) {                               // 第一次：发给对接人（角色路由——OPS-241）
      await notify({ to: owner, payload: { apiDiff: plan.apiDiff, sunset: plan.sunset, dependents: ds.map(d => d.id) }, ackRequired: true, escalateAfter: '24h' });
      notified.set(owner, Date.now());
    } else if (Date.now() - sentAt >= ESCALATE_AFTER_MS && !escalated.has(owner)) {   // ack 超时升级（OPS-303）：只催一次
      await notify({ to: owner, payload: { apiDiff: plan.apiDiff, escalate: true, dependents: ds.map(d => d.id) } });
      escalated.add(owner);
    }
  }
  const blocked = unacked.length > 0 && !plan.hotfixWaiver;   // ack 门（OPS-245）；紧急发布豁免（OPS-229）
  await audit({ plan: plan.id, unacked, waived: unacked.length > 0 && !!plan.hotfixWaiver, blocked });   // ack 记录审计（OPS-220）
  return blocked ? { blocked: true, unacked } : { blocked: false, unacked };
}
```

**评分点**:
- 依赖方识别（API 变更消费方——OPS-303）。
- ack 门阻断 + 超时升级（OPS-245）。
- 角色路由（OPS-241）。
- 豁免 + 审计（OPS-229/OPS-220）。

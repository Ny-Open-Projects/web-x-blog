---
title: [NODE-822] 笔试题——实现上下游配额自动协商（超限预警与再分配）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-822：手写配额协商

**需求与边界**：
- 需求：配额管理（NODE-710）——① 使用率监控（逼近上限告警——NODE-710）；② 配额再分配（大促上游间调配——NODE-710 可协商）；③ 协商协议（向下游请求临时配额——自动化协商 API）；④ 全局一致性校验（NODE-699）。
- 边界：① 协商的授权（再分配需双方同意——API 确认语义）；② 临时配额的 TTL（活动期——到期回收）；③ 配额协商的审计（OPS-220）。

**答**：
```javascript
function startQuotaNegotiator(downstream, { threshold = 0.8, intervalMs = 60_000 } = {}) {
  let negotiating = false;                              // 同一时刻只谈一轮
  const timer = setInterval(async () => {               // 使用率监控 → 协商触发
    if (negotiating || quotaUsedPct(downstream) <= threshold) return;
    negotiating = true;
    try { await negotiateQuota(downstream); }
    catch (e) { escalateQuotaConflict(downstream, { ok: false, error: e.message }); }   // 协商请求本身出错：升级人工
    finally { negotiating = false; }
  }, intervalMs);
  return () => clearInterval(timer);
}
async function negotiateQuota(downstream) {
  const request = { current: quota(downstream), wanted: quota(downstream) * 1.5,
    reason: '大促扩容', until: endOfCampaign() };
  const granted = await downstreamQuotaAPI.request(request, {   // 自动协商（确认语义——NODE-710）
    auth: CONTRACT_ADMIN_TOKEN });
  if (granted.ok) {
    quota.set(downstream, granted.newQuota);           // 生效
    await audit({ action: 'quota-negotiated', downstream, granted });   // 审计（OPS-220）
    scheduleRevert(downstream, request.until);         // TTL 到期回收
  } else escalateQuotaConflict(downstream, granted);   // 协商失败升级（人工）
}
// 需求④：全局一致性校验（NODE-699）——所有下游配额之和不超过全局上限，且单下游配额合法
function verifyQuotaConsistency(downstreams, globalLimit) {
  const items = downstreams.map(d => ({ downstream: d, q: quota(d) }));
  const sum = items.reduce((a, x) => a + x.q, 0);
  const bad = items.filter(x => !(x.q >= 0) || x.q > globalLimit).map(x => x.downstream);
  return { ok: sum <= globalLimit && bad.length === 0, sum, globalLimit, bad };
}
```

**评分点**:
- 使用率监控触发协商（80% 告警前置——NODE-710）。
- 自动协商 API（确认语义 + TTL 回收）。
- 协商失败升级人工（可解释冲突——OPS-278）。
- 审计留痕（OPS-220）。

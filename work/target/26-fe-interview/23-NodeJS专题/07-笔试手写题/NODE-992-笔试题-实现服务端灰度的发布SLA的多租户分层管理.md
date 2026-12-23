---
title: [NODE-992] 笔试题——实现 SLA 多租户分层管理（租户级 SLA 分层）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-992：手写租户分层

**需求与边界**：
- 需求：租户 SLA 分层（NODE-678/NODE-992）——① 租户级 SLA 定义（金/银/铜——权限联动）；② 分层容量分配（金租户高配额——NODE-678）；③ 分层的巡检；④ 分层的变更。
- 边界：① 分层的容量校验（NODE-699）；② 分级的权限；③ 分层的通知。

**答**：
```javascript
const TENANT_TIERS = {
  gold: { sla: { availability: 0.9995 }, quota: { qps: 1000 } },
  silver: { sla: { availability: 0.999 }, quota: { qps: 300 } },
  bronze: { sla: { availability: 0.995 }, quota: { qps: 50 } },
};
async function tenantTierCheck() {
  const findings = [];
  for (const [tier, cfg] of Object.entries(TENANT_TIERS)) {
    const tenants = tenantsOf(tier);
    const cap = await capacityFor(tier);                // NODE-678 分层容量
    const required = tenants.length * cfg.quota.qps;
    if (required > cap) {
      const f = { type: 'TIER_CAP_MISMATCH', tier, required, cap, fix: '扩容或升配（NODE-699）' };
      await alert(f); findings.push(f);                 // 巡检告警
    }
  }
  return { findings, aligned: findings.length === 0 };
}
// 分层的变更：变更前先校验目标层的容量，变更留审计
async function changeTenantTier(tenant, tier, { by } = {}) {
  if (!TENANT_TIERS[tier]) throw new Error(`UNKNOWN_TIER:${tier}`);
  const cap = await capacityFor(tier);
  const required = (tenantsOf(tier).length + 1) * TENANT_TIERS[tier].quota.qps;   // 多这一个租户之后的需求
  if (required > cap) throw new Error('TIER_CAP_EXCEEDED');   // 分层的容量校验（NODE-699）
  const prev = tenant.tier;
  tenant.tier = tier;
  await audit({ tenant: tenant.id, from: prev, to: tier, by });
  return tenant;
}
```

**评分点**:
- 租户分层 SLA（金/银/铜）。
- 分层容量校验（NODE-678/NODE-699）。
- 巡检告警。

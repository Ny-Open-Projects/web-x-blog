---
title: [AGT-806] 平台对租户的配额（调用数/token/工具次数）与计费模型怎么设计？
date: 2026-11-21
categories: [AI与Agent]
tags: [前端面试, 面试题, Agent]
type: 面试题
---

## AGT-806：平台对租户的配额（调用数/token/工具次数）与计费模型怎么设计

**答**：
- 配额三层：月度包（合同量）、突发上限（防单租户打爆共享资源）、单任务上限（防死循环）。配额扣减实时（Redis 原子操作），日终对账。
- 计费模型：按实际用量（token+工具调用+存储）分项计价，套餐折扣在出账层算；成本明细按任务/Agent/工具维度可查（租户自助账单）。
- 超额策略可配：硬停（合同约定）/软限（降速+通知）/超量计费；策略执行在网关（拒绝)与运行时（任务暂停）两层。

```javascript
const QUOTA_LUA = [
  "local m = tonumber(redis.call('HGET', KEYS[1], 'month') or '0')",
  "local b = tonumber(redis.call('HGET', KEYS[1], 'burst') or '0')",
  "local ml = tonumber(redis.call('HGET', KEYS[1], 'monthLimit') or '0')",
  "local bl = tonumber(redis.call('HGET', KEYS[1], 'burstLimit') or '0')",
  "local t = tonumber(ARGV[1])",
  "if m + t > ml then return 1 end",
  "if b + t > bl then return 2 end",
  "redis.call('HINCRBY', KEYS[1], 'month', t)",
  "redis.call('HINCRBY', KEYS[1], 'burst', t)",
  "return 0",
].join('\n');
async function checkQuota(tenant, est) {
  const key = `quota:${tenant}`;
  const res = await redis.eval(QUOTA_LUA, 1, key, String(est.tokens));
  if (res === 1) return policy.onExceed(tenant);   // 硬停/软限/超量
  if (res === 2) return throttle(tenant);
  return { ok: true };                             // 检查+扣减原子完成
}
```


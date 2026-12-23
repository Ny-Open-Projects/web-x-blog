---
title: [NODE-843] 笔试题——实现熔断配置中心（接口级动态参数）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-843：手写熔断配置

**需求与边界**：
- 需求：熔断配置中心（NODE-669/NODE-663）——① 接口级熔断参数（阈值/窗口/半开——per 接口动态配置，NODE-663 热更）；② 配置校验（参数合理性——OPS-315 规则）；③ 灰度生效（OPS-228）；④ 配置审计（OPS-219）。
- 边界：① 参数热更（breaker 运行中参数更新——NODE-663 分类目）；② 熔断配置的演练验证（参数合理性实测——OPS-281）；③ 配置与降级联动（熔断触发降级链——NODE-778）。

**答**：
```javascript
const hash32 = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };   // FNV-1a：灰度判定要稳定
function createBreakerConfigCenter(configCenter, { instanceId, drill } = {}) {
  const breakerConfigs = new Map();                      // 接口 → 熔断参数（动态）
  const breakers = new Map();
  const inRollout = (api, pct) => pct >= 100 || (hash32(`${api}:${instanceId}`) % 100) < pct;   // 灰度生效：同一个实例每次算出来一样（OPS-228）
  async function onConfig(newCfg) {
    for (const [api, cfg] of Object.entries(newCfg ?? {})) {
      if (!validBreakerCfg(cfg)) { alert({ type: 'BAD_BREAKER_CFG', api }); continue; }   // 校验（OPS-315）
      if (!inRollout(api, cfg.rolloutPct ?? 100)) continue;   // 不在灰度内：等放量
      const prev = breakerConfigs.get(api) ?? DEFAULT;
      breakerConfigs.set(api, cfg);                      // 热更（NODE-663）
      breakers.get(api)?.updateParams(cfg);              // 运行中参数更新（NODE-732）
      await audit({ api, prev, next: cfg });             // 审计（OPS-219）
      if (drill && !(await drill(api, cfg))) {           // 演练验证：参数合不合理实测（OPS-281），不过就回滚
        breakerConfigs.set(api, prev); breakers.get(api)?.updateParams(prev);
        alert({ type: 'BREAKER_CFG_DRILL_FAIL', api });
      }
    }
  }
  configCenter.on('breaker-config', onConfig);
  function getBreaker(api) {
    let b = breakers.get(api);
    if (!b) { b = new CircuitBreaker({ ...(breakerConfigs.get(api) ?? DEFAULT) }); breakers.set(api, b); }   // 建了要存回去：不然每次都是新实例，失败计数攒不起来
    return b;
  }
  return { getBreaker, onConfig, configs: breakerConfigs };
}
```

**评分点**:
- 接口级动态参数（per 接口配置——NODE-663 热更）。
- 参数校验（OPS-315）+ 灰度生效（OPS-228）。
- 运行中参数更新（breaker.updateParams——NODE-732 联动）。
- 配置审计 + 演练验证（OPS-219/OPS-281）。

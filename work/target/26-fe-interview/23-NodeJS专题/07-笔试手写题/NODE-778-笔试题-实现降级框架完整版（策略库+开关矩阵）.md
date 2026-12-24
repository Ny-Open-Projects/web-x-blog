---
title: [NODE-778] 笔试题——实现降级框架完整版（策略库 + 开关矩阵 + 观测）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-778：手写降级框架

**需求与边界**：
- 需求：统一降级框架（NODE-690）——① 策略库（cache/default/trim/static——组合声明）；② 开关矩阵（手动 L1-L4 + 自动熔断触发——OPS-329）；③ 降级标记（响应头 + body——NODE-690）；④ 降级率看板数据（按接口/原因聚合）。
- 边界：① 降级策略链（首选缓存 → 失败试默认 → 最终静态——策略级联）；② 手动降级的生效检查（开关变更后验证降级路径真的工作——演练）；③ 降级数据的可信标注（TTL/来源——前端展示依据）。

**答**：
```javascript
const strategies = {
  cache: async (key) => ({ data: await staleCache.get(key), ttl: staleTtl(key), source: 'cache' }),
  default: (d) => ({ data: d, source: 'default' }),
  static: (s) => ({ data: s, source: 'static' }),
  trim: (r) => ({ data: Array.isArray(r?.items) ? r.items.slice(0, r?.limit ?? 3) : r, source: 'trim' }),
};
function degradeMiddleware(routes) {
  return async (req, res, next) => {
    const level = degradeMatrix.current();             // OPS-329 开关矩阵
    const route = routes[req.route?.path];
    if (route?.levels?.includes(level)) {              // 该接口该档位降级
      let out = null, used = null;
      for (const s of route.strategyChain) {           // 策略级联（cache→default→static）
        try { out = await strategies[s](route.args); } catch { out = null; }
        if (out?.data != null) { used = s; break; }     // 没拿到数据（缓存里没有）不算成功，接着往下试
      }
      res.setHeader('X-Degraded', `${level}:${used ?? 'NONE'}`);   // 降级标记：档位 + 实际生效的策略
      telemetry.push({ type: 'DEGRADED', path: req.route.path, level, strategy: used ?? 'NONE' });   // 看板按接口 / 原因聚合
      return res.json(used ? { ...out, degraded: true } : { data: null, degraded: true });   // 降级标记（NODE-690）；整条链都没拿到：不带上一次失败的来源标注
    }
    next();
  };
}
// 降级率看板数据（NODE-690）
function initDegradeDashboard(telemetry) { telemetry.aggregate('DEGRADED', { by: ['path', 'level'] }); }
// ② 手动降级生效检查（演练）：切档后真实跑一次中间件，确认 X-Degraded 标记生效
async function verifyDegrade(level, routes, probeReq) {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; },
    json(b) { this.body = b; } };
  await degradeMiddleware(routes)(probeReq, res, () => { res.body = { degraded: false }; });
  return { ok: res.headers['X-Degraded']?.startsWith(level + ':') && res.body?.degraded === true,
    header: res.headers['X-Degraded'] };
}
```

**评分点**:
- 策略级联（cache→default→static——链式降级）。
- 开关矩阵 + 熔断双触发（手动 L1-L4 + 自动——OPS-329）。
- 降级标记双通道（header + body——NODE-690）。
- 降级率聚合（按接口/原因——可观测）。

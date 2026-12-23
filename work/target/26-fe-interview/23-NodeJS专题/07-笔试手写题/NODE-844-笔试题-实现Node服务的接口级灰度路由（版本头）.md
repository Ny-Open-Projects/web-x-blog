---
title: [NODE-844] 笔试题——实现接口级灰度路由（接口版本 + 用户分组）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-844：手写接口灰度

**需求与边界**：
- 需求：接口级灰度（NODE-668/NODE-694）——① 接口级版本路由（部分接口走新版本——per 接口配置，OPS-254 分片语义）；② 用户分组路由（稳定哈希——ENG-296）；③ 版本兼容（新接口数据旧接口消费——OPS-205）；④ 接口级回滚（单接口回滚——不影响其他，OPS-254 分片）。
- 边界：① 接口级灰度的配置（路由表声明——NODE-843 配置中心）；② 接口间依赖（A 接口新版本依赖 B 新版本——依赖声明，NODE-740 DAG）；③ 灰度完成后的收敛（OPS-224）。

**答**：
```javascript
// 接口级灰度路由表（配置中心——NODE-843）：处理函数写名字，运行时再从 handlers 里取
const apiGray = {
  '/order/v2/create': { pct: 10, stable: 'createV1', canary: 'createV2' },
  '/order/v2/detail': { pct: 10, stable: 'detailV1', canary: 'detailV2',
    depends: ['/order/v2/create'] },                   // 依赖声明（NODE-740 DAG）
};
const hit = (path, req) => {                            // 稳定哈希（ENG-296）：同一个用户每次落同一边
  const cfg = apiGray[path];
  return cfg.pct > 0 && (cfg.pct >= 100 || graySplit(req.user?.id ?? req.ip, { layer: `api:${path}` }));
};
function routeGray(req) {
  const cfg = apiGray[req.route.path];
  if (!cfg) return stableHandler(req);                 // 无灰度配置走 stable
  // 依赖声明（NODE-740 DAG）：本接口新版本依赖的上游，对这个用户还没放开新版本，就也走 stable
  const depsReady = (cfg.depends ?? []).every((d) => hit(d, req));
  return depsReady && hit(req.route.path, req) ? handlers[cfg.canary](req) : handlers[cfg.stable](req);
}
// pct = 0 单接口回滚（不影响别的接口）；100 = 收敛完成（OPS-224）
function setRollout(path, pct) {
  const cfg = apiGray[path];
  if (!cfg) return false;
  cfg.pct = pct;
  return true;
}
```

**评分点**:
- 接口级灰度路由表（per 接口配置——OPS-254 分片语义）。
- 依赖声明约束（DAG——NODE-740）。
- 稳定哈希分流（ENG-296）。
- 接口级回滚（单接口——不影响其他——OPS-254）。

---
title: [NODE-831] 笔试题——实现接口审计覆盖扫描（哪些接口缺审计）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-831：手写审计覆盖

**需求与边界**：
- 需求：审计覆盖扫描（NODE-775）——① 敏感操作路由扫描（写操作/管理操作——路由表枚举）；② 审计中间件覆盖校验（每个敏感路由有审计——NODE-775）；③ 审计字段完整性（operator/action/target——OPS-220 要素）；④ 缺口清单（哪些接口缺审计——修复清单）。
- 边界：① 敏感操作的定义（写操作默认敏感——fail-closed）；② 路由枚举的来源（express router 栈——自动化提取）；③ 覆盖率报告（CI——OPS-289 跑数据）。

**答**：
```javascript
// 路由枚举（express router 栈——自动化提取）：{ method, path, middleware: [中间件函数名] }
function listRoutes(router, base = '') {
  const routes = [];
  for (const layer of router.stack ?? router._router?.stack ?? []) {
    if (layer.route) {
      const path = (base + String(layer.route.path)).replace(/\/{2,}/g, '/');
      for (const method of Object.keys(layer.route.methods))
        routes.push({ method: method.toUpperCase(), path, middleware: layer.route.stack.map(h => h.handle.name || 'anonymous') });
    } else if (layer.handle?.stack) {                  // 子路由器：带着挂载前缀往下找
      routes.push(...listRoutes(layer.handle, layer.path ? base + layer.path : base));
    }
  }
  return routes;
}
function auditCoverage(routerStack) {
  const sensitive = routerStack.filter(r =>
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method) || isAdminPath(r.path));   // fail-closed：写操作默认敏感（NODE-775）
  const uncovered = sensitive.filter(r => !r.middleware.includes('audit'));
  const fieldIssues = auditRoutes().filter(r =>
    !['operator', 'action', 'target', 'ts'].every(f => f in r));   // 要素完整性（OPS-220）
  return {
    coverage: sensitive.length ? 1 - uncovered.length / sensitive.length : 1,   // 没有敏感路由：算 100%，不是 NaN
    uncovered: uncovered.map(r => ({ path: r.path, method: r.method,
      fix: '加 audit 中间件（NODE-775）' })),
    fieldIssues,
    ci: '覆盖率 < 100% 阻断发布（OPS-289 跑数据）',
  };
}
// CI 门禁：有敏感路由没审计、或审计记录缺要素，就抛错阻断发布
function assertAuditCoverage(routerStack) {
  const r = auditCoverage(routerStack);
  if (r.uncovered.length || r.fieldIssues.length)
    throw new Error(`审计覆盖不达标：${r.uncovered.length} 个敏感路由缺审计，${r.fieldIssues.length} 条记录缺要素`);
  return r;
}
```

**评分点**:
- fail-closed 敏感操作定义（写操作默认敏感——NODE-775）。
- 路由栈自动枚举（express router——自动化）。
- 要素完整性校验（OPS-220 四要素）。
- CI 覆盖率门禁（OPS-289）。

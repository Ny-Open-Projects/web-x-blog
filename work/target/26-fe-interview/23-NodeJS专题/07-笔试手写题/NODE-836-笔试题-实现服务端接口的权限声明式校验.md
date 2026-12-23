---
title: [NODE-836] 笔试题——实现权限声明式校验（装饰器 + 矩阵）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-836：手写权限校验

**需求与边界**：
- 需求：声明式权限——① 权限装饰器（@require('order:read')——路由声明）；② 权限矩阵校验（角色×动作）；③ 数据范围校验（部门/租户——deny 原因码）；④ 权限缓存（同用户同请求缓存——NODE-742 memoize）。
- 边界：① deny 结构化（原因码可展示）；② 权限与租户上下文合并（NODE-745）；③ 权限变更即时生效（缓存失效）。

**答**：
```javascript
const PERMISSIONS = { approver: ['order:read', 'order:approve'], auditor: ['order:read'] };
// 权限矩阵校验（角色 × 动作）；deny 带结构化原因码
function requirePermission(action) {
  return (req, res, next) => {
    const user = ctx.getStore()?.user;                 // 与租户上下文合并（NODE-745）
    if (!user) return res.status(401).json({ code: 'UNAUTHENTICATED', reason: '未登录' });
    const role = req._role ??= resolveRole(user, ctx);   // 同请求缓存（memoize——NODE-742）
    const matrix = PERMISSIONS[role];
    if (!matrix) return res.status(403).json({ code: 'PERM_DENIED', reason: 'NO_ROLE' });
    if (!matrix.includes('*') && !matrix.includes(action))
      return res.status(403).json({ code: 'PERM_DENIED', reason: 'NO_PERMISSION' });
    next();
  };
}
// 数据范围校验（部门 / 租户）：资源归谁由路由声明
function requireScope(ownerOf) {
  return async (req, res, next) => {
    const tenant = ctx.getStore()?.tenant;
    const owner = await ownerOf(req);                  // 资源所属租户 / 部门
    if (owner !== undefined && owner !== tenant)
      return res.status(403).json({ code: 'OUT_OF_SCOPE', reason: '跨租户' });
    next();
  };
}
// 声明式：路由上挂
function mountOrderRoute(router) {
  router.get('/orders/:id', auth(), requirePermission('order:read'),
    requireScope((req) => orders.tenantOf(req.params.id)), handler);
}
```

**评分点**:
- 装饰器声明式（路由声明）。
- 数据范围校验（跨租户 deny）。
- deny 结构化原因码（可展示）。
- 与租户上下文合并（NODE-745）。

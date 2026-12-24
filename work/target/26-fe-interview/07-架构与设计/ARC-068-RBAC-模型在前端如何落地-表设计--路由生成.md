---
title: [ARC-068] RBAC 模型在前端如何落地（表设计 + 路由生成）？
date: 2026-11-17
categories: [前端架构]
tags: [前端面试, 面试题, 17]
type: 面试题
---

## ARC-068：RBAC 模型在前端如何落地（表设计 + 路由生成）？
**答**：
- 模型：用户 → 角色 → 权限（permission = 资源 + 操作），前端只持有"权限码集合"，路由表按权限码过滤生成。
- 铁律：前端权限只是体验优化（隐藏不可用入口），授权判断必须在服务端复核。
- 动态路由：登录后拉权限码，用 meta.code 匹配生成可访问路由，未授权路由 404/403。

```typescript
// 补桩：RBAC 权限（修前 api 未定义 + 顶层 await）
const api = { get: async () => ['order:list', 'order:refund'] };
class AppRoute {}
const OrderList = 'OrderList', Refund = 'Refund', Stock = 'Stock';
async function boot() {
  const permissions = await api.get('/me/permissions');
  const routes = [
    { path: '/orders', component: OrderList, meta: { code: 'order:list', title: '订单管理' } },
    { path: '/orders/:id/refund', component: Refund, meta: { code: 'order:refund' } },
    { path: '/stock', component: Stock, meta: { code: 'stock:write' } },
  ];
  function buildAccessibleRoutes(all, perms) {
    return all.filter(r => !r.meta.code || perms.includes(r.meta.code));
  }
  return buildAccessibleRoutes(routes, permissions);
}
```

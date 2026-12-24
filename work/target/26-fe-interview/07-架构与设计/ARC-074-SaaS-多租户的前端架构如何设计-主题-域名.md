---
title: [ARC-074] SaaS 多租户的前端架构如何设计（主题/域名/功能开关）？
date: 2026-11-17
categories: [前端架构]
tags: [前端面试, 面试题, 17]
type: 面试题
---

## ARC-074：SaaS 多租户的前端架构如何设计（主题/域名/功能开关）？
**答**：
- 租户识别：域名映射（tenant-a.saas.com）为主、登录路径/子路径为辅，识别结果全局注入。
- 三层隔离：主题（CSS 变量 + 品牌 Token 运行时注入）、功能（Feature Flag 服务端下发）、路由与数据（租户 id 全局上下文，服务端强校验）。
- 架构关键：租户配置要有"平台默认 + 租户覆盖"的合并机制，白标部署不重新构建。

```typescript
// 补桩：多租户装配（修前 defaultPlatformConfig 等未定义）
const semantic = { primary: '#000' };
const defaultPlatformConfig = { theme: { primary: '#1677ff' }, routes: {} };
const defaultFeatures = { reports: true, export: false };
const api = { get: async (u) => ({ id: 'tenant-a', theme: {}, features: {} }) };
const applyTheme = (t) => t;
const FeaturesKey = 'FeaturesKey';
const provide = (k, v) => {};
const router = { setRoutes: (r) => {} };
const baseRoutes = [];
const filterRoutes = (r) => r;
function resolveTenant(host) {
  const sub = host.split('.')[0];
  return api.get(`/tenants/${sub}/config`);
}
const tenantConfig = { id: 'tenant-a', theme: {}, features: {} };
const config = { ...defaultPlatformConfig, ...tenantConfig, features: { ...defaultFeatures, ...tenantConfig.features } };
applyTheme(config.theme);
provide(FeaturesKey, config.features);
router.setRoutes(filterRoutes(baseRoutes, config));
```

---


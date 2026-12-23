---
title: [NODE-913] 笔试题——实现发布后资源清理编排（旧资源/旧配置/旧实例）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-913：手写清理编排

**需求与边界**：
- 需求：发布后清理（OPS-256/OPS-227）——① 旧资源清理（N-2——OPS-301 残留检查前置）；② 旧配置清理（废弃配置项——NODE-694 废弃统计）；③ 旧实例清理（缩容——NODE-834）；④ 清理的编排顺序（依赖顺序——清理前验证无流量，OPS-301 探测）。
- 边界：① 清理的守卫（回滚目标资源永不清理——OPS-243）；② 清理的审计（OPS-220）；③ 清理失败的告警（OPS-256）。

**答**：
```javascript
async function postReleaseCleanup(release) {
  const rollbackTarget = release.rollbackTarget ?? release.prev;   // 回滚目标（通常就是上一版）
  const checks = [
    { name: 'stale-versions',
      // 残留检查前置（OPS-301）+ 回滚目标永不清理（OPS-243）
      guard: async () => residueRate() < 0.01 && release.prev2 !== rollbackTarget,
      run: () => cleanAssets(release.prev2) },
    { name: 'deprecated-config', guard: () => noTraffic(deprecatedKeys), run: () => removeDeprecatedConfig() },   // NODE-694
    { name: 'scale-down', guard: () => qpsStable(), run: () => scaleDown() },   // NODE-834
  ];
  const done = [], deferred = [], failed = [];
  for (const c of checks) {                            // 编排顺序：资源 → 配置 → 实例（清理前验证无流量，OPS-301）
    if (!(await c.guard())) { deferred.push(c.name); deferCleanup(c); continue; }   // 守卫没过：延迟清理
    try { await c.run(); done.push(c.name); audit({ action: 'cleanup', name: c.name }); }   // 审计（OPS-220）
    catch (e) { failed.push(c.name); alert({ type: 'CLEANUP_FAIL', name: c.name, error: String(e) }); }   // 清理失败告警（OPS-256）
  }
  return { done, deferred, failed };
}
```

**评分点**:
- 三类清理（资源/配置/实例——OPS-301）。
- 守卫前置（残留检查/无流量探测——OPS-301）。
- 回滚目标永不清理（OPS-243）。
- 审计 + 延迟清理（OPS-220）。

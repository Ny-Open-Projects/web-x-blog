---
title: [NODE-938] 笔试题——实现多版本并存清理验证（清理后无 404）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-938：手写清理验证

**需求与边界**：
- 需求：清理验证（OPS-301）——① 清理前残留检查（OPS-301）；② 清理后验证（旧资源无 404 请求）；③ 清理的回滚（误清理恢复——OPS-256）；④ 清理的排程（低峰——NODE-764）。
- 边界：① 残留率阈值（OPS-301）；② 404 监控（OPS-256）；③ 清理的白名单（回滚目标——OPS-243）。

**答**：
```javascript
async function cleanupWithVerify(release, { now = Date.now } = {}) {
  const target = release.prev2;                        // 要清理的是 N-2
  if (residueRate(release.prev2) > 0.01) return defer('残留 >1%——OPS-301');   // 清理前残留检查
  // 白名单：要清理的对象本身就是回滚目标时不清理（OPS-243）——比的是 prev2，不是 prev
  if (target === (release.rollbackTarget ?? release.prev)) return defer('回滚目标——OPS-243');
  if (!isLowPeak(now())) return defer('低峰再清——NODE-764');   // 清理的排程：低峰，404 也有缓冲
  await cleanAssets(target);
  const notFoundRate = await monitor404(target.assets, { window: 1 * 3600_000 });   // 清理后验证：旧资源无 404（OPS-256）
  let restored = false;
  if (notFoundRate > 0) {                              // 有 404：恢复 + 告警（误清理恢复，OPS-256）
    await restoreAssets(target); restored = true;
    alert({ type: 'CLEANUP_404', version: target });
  }
  audit({ action: 'cleanup', version: target, notFoundRate, restored });
  return { cleaned: !restored, notFoundRate, restored };
}
```

**评分点**:
- 残留检查前置（OPS-301）。
- 回滚目标白名单（OPS-243）。
- 清理后 404 监控 + 恢复（OPS-256）。
- 低峰排程（NODE-764）。

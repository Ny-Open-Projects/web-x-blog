---
title: [NODE-930] 笔试题——实现多维度回滚验证（入口/数据/配置/依赖）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-930：手写多维验证

**需求与边界**：
- 需求：回滚多维验证（OPS-227）——① 入口验证（旧入口可达——OPS-243）；② 数据验证（三层）；③ 配置验证（OPS-228 快照恢复——对齐）；④ 依赖验证（运行时）；⑤ 验证报告（OPS-227）。
- 边界：① 验证的并行（四维并行——NODE-729）；② 验证的分级（block/warn——OPS-229）；③ 验证阻塞善后（OPS-227）。

**答**：
```javascript
const DIMS = ['entry', 'data', 'config', 'deps'];
// 一维没过的判定：抛错 = block；返回 ok:false 或 gate:'BLOCK' = 没过，级别取返回值里的 level（缺省 block）
function failuresOf(results) {
  return results.flatMap((r, i) => {
    if (r.status === 'rejected') return [{ dim: DIMS[i], level: 'block', detail: String(r.reason) }];
    const v = r.value;
    if (v?.ok === false || v?.gate === 'BLOCK')
      return [{ dim: DIMS[i], level: v.level ?? 'block', detail: v.issues ?? v.undeclared ?? v }];
    return [];
  });
}
async function multidimRollbackVerify(release) {
  const results = await Promise.allSettled([             // 四维并行（NODE-729）
    verifyEntryReachable(release.prev),                // 入口验证（OPS-243）
    verifyRollbackData(release.canaryWrites, release.stable),   // 数据验证（三层）
    verifyConfigSnapshot(release.configSnapshot),      // 配置验证（OPS-228）
    runtimeDependencyVerify(release),                  // 依赖验证
  ]);
  const failures = failuresOf(results);
  if (failures.some(f => f.level === 'block'))
    await blockReleaseCompletion(release);             // 验证阻塞善后（OPS-227）
  return { pass: !failures.length, failures,
    report: forReviewBoard(failures) };                // 验证报告（OPS-261）
}
```

**评分点**:
- 四维并行验证（入口/数据/配置/依赖）。
- 分级（block/warn——OPS-229）。
- 阻塞善后（OPS-227）。
- 报告（OPS-261）。

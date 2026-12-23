---
title: [NODE-927] 笔试题——实现多版本并存兼容矩阵（运行时校验）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-927：手写兼容矩阵

**需求与边界**：
- 需求：多版本兼容（OPS-211/OPS-256）——① 版本矩阵声明（canary×stable——OPS-211）；② 运行时组合校验（实际版本组合——OPS-231）；③ 未声明组合的告警（OPS-256）；④ 矩阵的 CI 校验。
- 边界：① 矩阵的来源（发布计划——OPS-251）；② 运行时组合的采集（trace）；③ 矩阵的消费（灰度路由——NODE-776）。

**答**：
```javascript
// 组合的规范键：app@version 排序后拼接（同一个组合不论 trace 里的顺序，都得到同一个键）
const comboKey = combo => combo.map(x => `${x.app}@${x.version}`).sort().join('|');
async function compatMatrixRuntime(release) {
  const combos = await runtimeVersionCombos(release);   // 运行时组合（trace）
  const declared = new Set((release.compatMatrix ?? []).map(comboKey));   // 声明矩阵（OPS-211），来自发布计划（OPS-251）
  const undeclared = combos.filter(c => !declared.has(comboKey(c)));   // 未声明（OPS-256）
  if (undeclared.length)
    alert({ type: 'UNDECLARED_COMBO', combos: undeclared,
      risk: '未声明的版本组合——兼容性未知' });
  return {
    declared: [...declared], undeclared,
    allCompatible: !undeclared.length,
    gate: undeclared.length ? 'BLOCK' : 'PASS',        // 门禁
    allows: combo => declared.has(comboKey(combo)),    // 矩阵消费：灰度路由按它决定流量能不能打到这个组合（NODE-776）
  };
}
```

**评分点**:
- 声明矩阵 + 运行时组合比对（OPS-211/OPS-231）。
- 未声明组合告警（OPS-256）。
- 门禁联动。
- 矩阵消费（路由——NODE-776）。

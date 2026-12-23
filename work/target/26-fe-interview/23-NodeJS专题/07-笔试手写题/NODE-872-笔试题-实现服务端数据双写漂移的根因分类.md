---
title: [NODE-872] 笔试题——实现双写漂移根因分类（自动归因）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-872：手写漂移归因

**需求与边界**：
- 需求：双写漂移归因（NODE-793）——① 漂移样本分析（新旧值差异模式——OPS-331）；② 根因分类（双写 bug/并发覆盖/转换错误——NODE-793）；③ 自动修复的可行性判定（可修——OPS-259）；④ 根因报告（OPS-331）。
- 边界：① 并发覆盖的检测（写入时间戳对比——OPS-331）；② 转换函数的验证（transform 幂等测试——SCN-764 迁移）；③ 修复建议映射（每类根因——OPS-331）。

**答**：
```javascript
const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);   // 转换前后是对象：按值比，不按引用
function classifyDrift(drifts) {
  const causes = {};
  for (const d of drifts) {
    // 归因一次定好：新列没写上 = 双写遗漏；新列写入时间晚于旧列 = 并发覆盖；旧值转换后对不上新值 = 转换错误（OPS-331）
    const cause = d.newVal == null ? 'dual-write-bug'
      : d.newTs > d.oldTs ? 'concurrent-overwrite'
      : sameValue(transform(d.oldVal), d.newVal) ? 'unknown' : 'transform-bug';
    (causes[cause] ??= []).push(d);
  }
  const FIX = {
    'concurrent-overwrite': '接受新值（旧列重算）',
    'transform-bug': '修复 transform 函数 + 补偿（SCN-764）',
    'dual-write-bug': '补写新列（幂等补偿——NODE-868）',
    'unknown': '人工排查（样本对得上却报了漂移：对账口径有问题）',
  };
  return { causes, fix: Object.keys(causes).map(k => FIX[k]),
    autoFixable: !causes['dual-write-bug']?.length && !causes['unknown']?.length };   // 双写 bug 不可自动修（代码问题）
}
```

**评分点**:
- 三类根因（并发覆盖/转换错误/双写遗漏——OPS-331）。
- 时间戳判别法（并发覆盖——newTs > oldTs）。
- 自动修复可行性判定（双写 bug 不可自动修——代码问题走人工）。
- 修复建议映射（每类根因）。

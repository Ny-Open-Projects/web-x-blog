---
title: [NODE-907] 笔试题——实现灰度对冲看板（主指标+守护指标成对）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-907：手写对冲看板

**需求与边界**：
- 需求：对冲看板（OPS-252）——① 主指标与守护指标成对（OPS-252 映射）；② 合取判定（主达标 AND 守护不劣化——OPS-252）；③ 成对展示（看板纪律）；④ 判定失败的修复建议（OPS-252）。
- 边界：① 映射表配置化（OPS-252）；② 守护指标基线动态（OPS-304）；③ 判定的样本量（OPS-203）。

**答**：
```javascript
const HEDGE = { conversion: 'complaint_rate', latencyImprovement: 'cpu', deployFreq: 'changeFailRate' };
const MIN_SAMPLES = 100;                               // 判定的样本量（OPS-203）：样本不够不下结论
async function hedgeBoard(gray) {
  const pairs = (await Promise.all(Object.entries(HEDGE).map(async ([name, guardName]) => ({
    name, main: await metricVs(gray, name), guard: await metricVs(gray, guardName),   // 成对（OPS-252）；基线动态取（OPS-304）
    n: await sampleSize(gray),
  })))).map(p => ({
    ...p,
    pass: p.n < MIN_SAMPLES ? null : mainOk(gray, p.name) && guardOk(gray, HEDGE[p.name]),   // 合取（OPS-252）；样本不足记 null
  }));
  const judged = pairs.filter(p => p.pass !== null);
  return { pairs: pairs.map(p => ({ ...p, fix: p.pass === false ? hedgeFix(p) : null })),
    allPass: judged.length === pairs.length && judged.every(p => p.pass),   // 样本不足的不能算通过
    insufficient: pairs.length - judged.length,
    note: '合取判定——单指标优化不代表净收益（OPS-252）' };
}
```

**评分点**:
- 成对展示（OPS-252 看板纪律）。
- 合取判定（主 AND 守护——OPS-252）。
- 修复建议映射 + 动态基线（OPS-304）。
- 样本量约束（OPS-203）。

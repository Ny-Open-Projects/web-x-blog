---
title: [AGT-430] 笔试题——实现评测回归门禁（新旧对比+分级统计+阻断）？
date: 2026-11-20
categories: [AI与Agent]
tags: [前端面试, 笔试题, Agent]
type: 笔试题
---

## AGT-430：手写回归门禁：双版本跑集、逐任务对比、分级统计与阻断决策

**需求与边界**：
- 输入：评测集、新旧配置、阈值 {successDelta, costDelta}；输出：报告+决策（pass/block/gray）。
- 边界要求：① 新旧并行跑同集（环境固定 mock 工具）；② 逐任务分级（提升/持平/退化/翻转）；③ 核心成功率下降超阈值阻断；④ 成本上涨超阈值单独告警（质量过成本不过也要灰度）。

**答**：
```javascript
const avg = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
async function regressionGate({ suite, oldCfg, newCfg,
  thresholds = { successDelta: 0.02, costDelta: 0.1 } }) {
  const env = mockEnv(suite);                    // 固定环境（mock 工具）
  const [oldR, newR] = await Promise.all([
    runSuite(suite, oldCfg, env),
    runSuite(suite, newCfg, env)]);
  const cmp = suite.map(c => {
    const o = oldR.get(c.id), n = newR.get(c.id);
    const d = +((n.score - o.score).toFixed(6));      // 取 6 位小数：去掉浮点误差，临界比较才稳定
    // 翻转（成功 → 失败）先判：否则 1 → 0 这种最严重的翻转会被归成 worse
    const grade = o.score >= 1 && n.score < 1 ? 'flipped'
      : d > 0.1 ? 'better' : d < -0.1 ? 'worse' : 'same';
    return { id: c.id, old: o.score, new: n.score, delta: d,
      grade, costDelta: n.cost - o.cost, hard: c.hard ?? false };
  });
  const costOf = (run) => suite.reduce((s, c) => s + run.get(c.id).cost, 0);
  const stat = {
    successOld: avg(cmp.map(x => x.old)), successNew: avg(cmp.map(x => x.new)),
    delta: +(avg(cmp.map(x => x.new)) - avg(cmp.map(x => x.old))).toFixed(6),   // 成功率均值之差
    worse: cmp.filter(x => x.grade === 'worse' || x.grade === 'flipped'),
    hardWorse: cmp.filter(x => x.hard &&
      (x.grade === 'worse' || x.grade === 'flipped')),
    costDelta: +((costOf(newR) - costOf(oldR)) / (costOf(oldR) || 1)).toFixed(6),   // 成本相对涨幅（与计价单位无关）
  };
  let decision = 'pass';
  if (stat.delta < -thresholds.successDelta || stat.hardWorse.length)
    decision = 'block';                          // 核心退化或 hard case 翻转
  else if (stat.delta < 0)
    decision = 'gray';                           // 有下降但没超阈值：临界 → 灰度观察
  const costAlarm = stat.costDelta > thresholds.costDelta;   // 成本告警单独标记
  if (costAlarm)
    decision = decision === 'pass' ? 'gray' : decision;  // 质量过、成本不过 → 也要灰度
  return { decision, costAlarm, stat, worseList: stat.worse.slice(0, 10) };
}
```

**评分点**:
- 双版本同环境并行跑（mock 固定），对比公平。
- 逐任务四态分级（含 flipped 翻转单列）与 hard case 专项检查（hard case 翻转即阻断）。
- 三档决策（pass/gray/block）阈值清晰，成本超阈值触发降档。
- worseList 输出供人工分析，报告可归因。

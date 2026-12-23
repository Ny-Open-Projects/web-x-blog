---
title: [NODE-887] 笔试题——实现接口级熔断演练（注入 → 验证 → 报告）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-887：手写熔断演练

**需求与边界**：
- 需求：熔断演练（OPS-281/NODE-732）——① 注入下游故障（NODE-799 注入器）；② 熔断触发验证（open 事件 + 降级生效——NODE-732）；③ 恢复验证（half-open → closed——NODE-669）；④ 演练报告（触发时效/降级时效——OPS-215 计时）。
- 边界：① 注入范围（单下游/灰度小流量——OPS-281 范围限定）；② 演练与降级联动的完整性（NODE-778 链）；③ 报告进覆盖度（OPS-279）。

**答**：
```javascript
async function breakerDrill(target, { pct = 100, windowMs = 30_000 } = {}) {
  const t0 = Date.now();
  const timings = {};
  let openedOk = false, degradedOk = false;
  try {
    injector.inject({ target, type: 'error', pct, windowMs });   // 注入（NODE-799）：单下游、可限定小流量（范围——OPS-281）
    openedOk = await waitFor(() => breaker(target).state === 'open', 10_000);   // 熔断触发验证
    timings.opened = Date.now() - t0;
    degradedOk = await waitFor(() => degradeActive(target), 5_000);   // 降级生效（NODE-778）
    timings.degraded = Date.now() - t0;
  } finally {
    injector.stop();                                     // 清理（NODE-799）：不管前面成没成，注入都要停
  }
  const recoveredOk = await waitFor(() => breaker(target).state === 'closed', 30_000);   // 恢复（NODE-669）
  timings.recovered = Date.now() - t0;
  const report = { target, openedOk, degradedOk, recoveredOk, ...timings,
    pass: openedOk && degradedOk && recoveredOk && timings.recovered < 45_000 };   // 分段计时（OPS-215）：布尔是布尔，耗时是耗时
  await coverage.record({ mode: target, pass: report.pass });   // 覆盖度（OPS-279）
  return report;
}
```

**评分点**:
- 注入→熔断→降级→恢复全链验证（NODE-799/NODE-732/NODE-778）。
- 分段计时（OPS-215）。
- 恢复验证（NODE-669）。
- 覆盖度联动（OPS-279）。

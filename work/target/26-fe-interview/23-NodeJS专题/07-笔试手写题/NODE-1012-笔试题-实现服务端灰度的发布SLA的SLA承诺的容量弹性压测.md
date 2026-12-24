---
title: [NODE-1012] 笔试题——实现 SLA 弹性压测验证（扩容后 SLA 维持）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-1012：手写弹性压测

**需求与边界**：
- 需求：弹性压测（NODE-986/NODE-834）——① SLA QPS 压测（NODE-647 稳态）；② 扩容响应验证（HPA 触发→扩容→SLA 维持——NODE-834）；③ 分段计时（OPS-215）；④ 失败的处置（SLA 修正或扩容上限调高）。
- 边界：① 压测的影子标记（NODE-717）；② 分位断言；③ 审计（OPS-273）。

**答**：
```javascript
async function elasticSlaTest(sla) {
  const base = await loadTest({ qps: slaQps(sla) * 0.8, marker: 'shadow' });   // 基线（NODE-717）
  const surge = await loadTest({ qps: slaQps(sla) * 2, marker: 'shadow' });   // 2× 峰值
  const scaled = await waitForScale({ target: slaQps(sla) * 2 });   // HPA 扩容验证（NODE-834）
  const segments = { base, surge, scaledIn: scaled.scaleInMs };   // 分段（OPS-215）
  const pass = surge.p99 <= sla.latencyP99 && scaled.ok;
  // 审计要对两条路径都落：压测不通过正是最需要留痕的场景，
  // 早退 return 会让「失败处置」这条最关键的记录凭空消失
  audit({ sla: sla.id, pass, segments, measured: measured(surge) });   // 审计（OPS-273）
  if (!pass) return proposeSlaChange(sla, { to: measured(surge) });   // 失败处置：SLA 修正或扩容上限调高
  return { pass, segments };
}
```

**评分点**:
- 基线 + 峰值 + 扩容三段验证（NODE-647/NODE-834）。
- 分段计时 + 分位断言（OPS-215）。
- 失败处置。

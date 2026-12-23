---
title: [NODE-859] 笔试题——实现发布前检查清单执行器（硬/软门禁分级）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-859：手写发布门禁

**需求与边界**：
- 需求：发布门禁（OPS-229）——① 硬门禁（CI 绿/兼容矩阵/数据兼容）；② 软门禁（changelog/通知 ack——警告放行）；③ 豁免记录（OPS-229）；④ 门禁豁免率监控（OPS-289）。
- 边界：① 门禁项可配置（per 服务/发布类型——OPS-202 风险分级联动）；② 豁免的过期（OPS-315 有效性回看）；③ 执行记录审计（OPS-220）。

**答**：
```javascript
async function releaseGates(release, { level = 'normal', now = Date.now() } = {}) {
  const gates = GATE_TEMPLATES[level] ?? GATE_TEMPLATES.normal;   // 风险分级模板（OPS-202）：没配的等级按常规走
  const hard = gates.filter(g => g.hard), soft = gates.filter(g => !g.hard);
  const run = async (list) => Promise.all(list.map(async g => ({ name: g.name, hard: !!g.hard, ok: await g.check(release) })));   // 数据兼容等
  const hardResults = await run(hard), softResults = await run(soft);
  const hardFails = hardResults.filter(r => !r.ok), warnings = softResults.filter(r => !r.ok);
  const waiver = waiverFor(release, hardFails, now);    // 豁免记录（OPS-229）：带有效期（OPS-315），还得覆盖失败的门禁项
  if (hardFails.length && !waiver) {
    await audit({ gate: 'release', level, blocked: true, hardFails: hardFails.map(g => g.name) });   // 执行记录审计（OPS-220）
    return { blocked: true, hardFails: hardFails.map(g => g.name), warnings: warnings.map(g => g.name) };
  }
  if (waiver) await audit({ gate: 'waived', gates: hardFails.map(g => g.name), waiver });
  else await audit({ gate: 'release', level, passed: true });
  for (const w of warnings) warn(w.name);                // 软门禁警告放行
  gateStats.track(level, hardResults, softResults, { waived: !!waiver });   // 豁免率监控（OPS-289）
  return { blocked: false, waived: !!waiver, hardFails: hardFails.map(g => g.name), warnings: warnings.map(g => g.name) };
}
function waiverFor(release, hardFails, now) {
  const w = release.waiver;
  if (!w || !hardFails.length) return null;
  const live = w.expiresAt == null || w.expiresAt > now;   // 过期的豁免不算数
  const covers = w.gates === 'all' || hardFails.every(g => (w.gates ?? []).includes(g.name));
  return live && covers ? w : null;
}
```

**评分点**:
- 硬/软分级（OPS-229）。
- 风险分级模板（OPS-202 联动）。
- 豁免记录 + 豁免率监控（OPS-289）。
- 数据兼容门禁引用。

---
title: [NODE-868] 笔试题——实现对账差异自动补偿器（可修/人工分流）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-868：手写自动补偿

**需求与边界**：
- 需求：对账差异补偿（NODE-755/NODE-865）——① 差异分类（可自动修/需人工——OPS-259 边界）；② 自动补偿的幂等（补偿动作幂等键——NODE-655）；③ 补偿的审计与回滚（补偿失败——OPS-227）；④ 补偿率监控（自动补偿占比——NODE-682）。
- 边界：① 补偿的依赖顺序（补偿链——先修 A 再修 B，NODE-740 DAG）；② 补偿的风险分级（金额大的走人工——SCN-868 金额阈值）；③ 补偿的时效（T+1 内完成——SLA）。

**答**：
```javascript
const MANUAL_AMOUNT_FEN = 10_000;                       // 风险分级：金额 ≥ 100 元的差异不走自动（SCN-868）
const COMPENSATORS = {
  MISSING_ORDER: { auto: true, run: (d) => replayOrder(d) },       // 幂等重放（NODE-655）
  AMOUNT_MISMATCH: { auto: false, run: null },          // 金额差异走人工（SCN-868 阈值）
  STATUS_DIFF: { auto: (d) => d.amount < 100, run: (d) => fixStatus(d) },   // 条件自动
};
// 一条差异：金额大的、没声明自动的、执行失败的 → 人工池；自动的走幂等键
async function compensate(diff) {
  const c = COMPENSATORS[diff.kind];
  if (!c) { await enqueueManual({ ...diff, reason: 'UNKNOWN_KIND' }); return { blocked: true, manual: true, reason: 'UNKNOWN_KIND' }; }
  const auto = c.auto === true || (typeof c.auto === 'function' && c.auto(diff));
  const risky = (diff.amount ?? 0) >= MANUAL_AMOUNT_FEN;
  const automatic = auto && !risky;
  let result;
  if (automatic) {
    try { result = { auto: true, ...(await withIdempotency(`comp:${diff.id}`, () => c.run(diff))) }; }   // 补偿幂等（NODE-655）
    catch (e) { result = { auto: false, blocked: true, error: String(e) }; }   // 执行抛错也算失败：别让一条差异打断整批
  } else result = { auto: false, blocked: true, reason: risky ? 'AMOUNT_TOO_LARGE' : 'NOT_AUTO' };
  result.manual = !!result.blocked;
  if (result.blocked) await enqueueManual(diff);       // 补偿失败 → 人工兜底
  await audit({ kind: diff.kind, id: diff.id, auto: result.auto, manual: result.manual, result });   // 审计（OPS-220）
  compensationStats.track({ kind: diff.kind, auto: result.auto, manual: result.manual });   // 自动补偿占比（NODE-682）
  return result;
}
// 一批差异：按依赖排好再逐条补（先补订单、后修状态——NODE-740）；成环或依赖缺失的进人工池
async function compensateAll(diffs) {
  const byId = new Map(diffs.map((d) => [d.id, d]));
  const pending = new Set(diffs.map((d) => d.id)); const out = [];
  let progress = true;
  while (pending.size && progress) {
    progress = false;
    for (const id of [...pending]) {
      const d = byId.get(id);
      const deps = d.dependsOn ?? [];
      if (deps.some((x) => pending.has(x))) continue;   // 依赖的差异还没补：这一轮先跳过
      if (deps.some((x) => !byId.has(x))) await enqueueManual({ ...d, reason: 'DEP_MISSING' });   // 依赖的差异不在这批里
      else out.push([id, await compensate(d)]);
      pending.delete(id); progress = true;
    }
  }
  for (const id of pending) await enqueueManual({ ...byId.get(id), reason: 'DEP_CYCLE' });   // 互相等着：谁也补不了
  return out;
}
```

**评分点**:
- 差异分类分流（auto 条件声明——OPS-259 边界）。
- 补偿幂等（idemKey——NODE-655）。
- 补偿失败 → 人工兜底（显式降级）。
- 审计 + 监控（OPS-220）。

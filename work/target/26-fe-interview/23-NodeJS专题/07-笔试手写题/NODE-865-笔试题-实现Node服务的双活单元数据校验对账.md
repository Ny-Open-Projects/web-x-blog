---
title: [NODE-865] 笔试题——实现双活单元数据校验（切流后对账）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-865：手写单元对账

**需求与边界**：
- 需求：双活切流对账（NODE-852/NODE-682）——① 切流期间的写入双校验（单元切换窗口的数据——NODE-852 故障切换）；② 单元间数据同步校验（跨单元复制——OPS-195）；③ 差异修复（OPS-227 善后）；④ 切流回滚的数据一致性（OPS-277）。
- 边界：① 对账键（orderId）；② 对账窗口（切流时间窗——NODE-852）；③ 对账的自动化（定时——NODE-682 分片）。

**答**：
```javascript
async function unitReconcile(afterFailover) {
  const window = failoverWindow(afterFailover);        // 切流窗口（NODE-852）
  const mine = await primaryUnit.orders(window);       // 主单元
  const replica = await backupUnit.orders(window);     // 备单元（OPS-195 同步）
  const diff = reconcilePair(mine, replica);           // 对账键 orderId
  const manual = [];
  let autoFixed = 0;
  for (const d of diff) {
    const target = d.kind === 'REPLICA_MISSING' ? backupUnit   // 主有备无：往备单元补
      : d.kind === 'PRIMARY_MISSING' ? primaryUnit : null;    // 备有主无：切流窗口里备单元接的写入，得补回主单元
    if (!target || !d.autoFixable) { manual.push(d); continue; }   // 人工池
    try { await target.replay(d.record); autoFixed++; }   // 自动补（幂等——NODE-655）
    catch (e) { manual.push({ ...d, replayError: String(e) }); }   // 补失败：别丢，转人工
  }
  for (const d of manual) await enqueueDiffTicket(d);
  if (manual.length) await blockFailoverComplete();    // 差异未清阻塞切流完成（OPS-227）：自动补完的不算
  return { diff: diff.length, autoFixed, manual: manual.length };
}
// 对账自动化：定时跑（NODE-682 分片），哪一轮没差异了就停
function startReconcileLoop(afterFailover, { intervalMs = 5 * 60_000 } = {}) {
  let stopped = false;
  const timer = setInterval(async () => {
    if (stopped) return;
    if ((await unitReconcile(afterFailover)).diff === 0) stopped = true;
  }, intervalMs);
  return () => clearInterval(timer);
}
```

**评分点**:
- 切流窗口对账（NODE-852）。
- 自动补 + 人工池分流（NODE-655/OPS-259）。
- 差异未清阻塞切流完成（OPS-227 善后）。
- 单元间同步校验（OPS-195）。

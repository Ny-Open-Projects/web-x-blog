---
title: [NODE-889] 笔试题——实现连接泄漏自动修复（强制回收 + 告警）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-889：手写泄漏修复

**需求与边界**：
- 需求：连接泄漏（NODE-726）——① 泄漏检测（NODE-726 借出跟踪）；② 自动强制回收（超时连接——NODE-726 leakCheck）；③ 回滚未完成事务（连接回收前——事务回滚，NODE-749）；④ 泄漏根因修复闭环（泄漏点告警 → 修复——NODE-726）。
- 边界：① 强制回收的风险（事务回滚——数据一致性；OPS-277）；② 泄漏频率监控（NODE-726）；③ 回收的审计（OPS-220）。

**答**：
```javascript
const LEAK_MS = 30_000, LEAK_RATE_LIMIT = 5;             // 借出超 30s 算泄漏；一小时回收超过 5 次 = 泄漏成风
function createLeakDetector(pool, { intervalMs = 10_000 } = {}) {
  const recovered = [];                                   // 近一小时的回收时间（泄漏频率监控——NODE-726）
  const sweep = async () => {
    const found = [];
    for (const [conn, meta] of [...pool.leased]) {
      if (Date.now() - meta.since <= LEAK_MS) continue;
      try { await pool.forceRollback(conn); }             // 回滚未完成事务（NODE-749 语义）：回收前先回滚
      catch (e) { found.push({ action: 'rollback-failed', error: String(e) }); }   // 连接已经死了也要回收，别卡住
      await pool.release(conn);                          // 强制回收
      const heldMs = Date.now() - meta.since;
      await alert({ type: 'CONN_LEAK_RECOVERED', stack: meta.stack, heldMs });   // 泄漏根因栈（NODE-726 借出跟踪）
      await audit({ action: 'conn-force-release', stack: meta.stack, heldMs });   // 回收审计（OPS-220）
      recovered.push(Date.now());
      found.push({ heldMs });
    }
    const hourAgo = Date.now() - 3600_000;
    while (recovered.length && recovered[0] < hourAgo) recovered.shift();
    if (recovered.length > LEAK_RATE_LIMIT) await alert({ type: 'CONN_LEAK_FREQUENT', lastHour: recovered.length });   // 常态化的泄漏要修根因
    return found;
  };
  const timer = setInterval(() => sweep().catch((e) => logger.error(e)), intervalMs);
  return { sweep, stop: () => clearInterval(timer) };
}
```

**评分点**:
- 强制回收前回滚事务（数据一致性——NODE-749）。
- 泄漏根因栈（NODE-726 借出跟踪）。
- 回收审计（OPS-220）。
- 泄漏频率监控（NODE-726）。

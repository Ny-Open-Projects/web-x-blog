---
title: [NODE-940] 笔试题——实现多服务回滚联动（组合回滚执行）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-940：手写组合回滚

**需求与边界**：
- 需求：组合回滚（OPS-251）——① 组合回滚顺序（逆序——OPS-251）；② 组合回滚的数据验证；③ 组合回滚的审计（OPS-273）；④ 组合回滚的演练（OPS-215）。
- 边界：① 逆序的语义（先回滚消费方——OPS-251）；② 组合回滚的部分失败（OPS-227）；③ 回滚的验证。

**答**：
```javascript
async function comboRollback(plans) {
  const reversed = [...plans].reverse();               // 逆序（OPS-251）：先回滚消费方；复制后反转，不改调用方的数组
  const results = [];
  for (const p of reversed) {
    // 一个服务回滚抛错，不能让后面的服务不回滚（OPS-227）：记下来，接着回滚其余的
    const r = await multidimRollback(p, { reason: 'combo' })   // 多维回滚复用（NODE-926）
      .catch(e => ({ action: 'ERROR', error: String(e) }));
    results.push({ app: p.app, ...r });
  }
  const failures = results.filter(r => !r.recovered);  // 组合回滚的部分失败（OPS-227）
  for (const f of failures) {
    alert({ type: 'COMBO_ROLLBACK_PARTIAL', app: f.app, action: f.action });
    await blockNextRelease(f.app);                     // 哪个服务没回滚干净，就阻塞哪个服务的下一次发布
  }
  audit({ combo: plans.map(p => p.app), results });    // 组合回滚的审计（OPS-273）
  return { results, ok: failures.length === 0 };
}
```

**评分点**:
- 逆序组合回滚（OPS-251）。
- 多维回滚复用（NODE-926）。
- 部分失败处理（OPS-227）。
- 审计（OPS-273）。

---
title: [NODE-795] 笔试题——实现多级超时编排器（树形 deadline 分配）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-795：手写超时编排

**需求与边界**：
- 需求：树形调用链的超时编排（NODE-642）——① 树形预算分配（父节点预算按子节点权重分配——剩余动态再分配）；② 快子节点完成预算回收（前序完成后剩余分配后序）；③ 关键子调用保障（must 子调用预算不足时抢占 may 的——优先级分配）。
- 边界：① 预算分配比例声明（权重配置化）；② 时钟漂移容忍（±1s）；③ 分配日志（预算分配与实际使用——调参依据）。

**答**：
```javascript
class TimeoutTree {
  constructor() { this.log = []; }                     // 分配日志（预算分配与实际使用——调参依据）
  async run(node, budget, parentSignal) {              // budget：这个节点还能花的毫秒数
    const start = performance.now();
    const left = () => budget - (performance.now() - start);   // 剩余预算（各节点用本地时钟——容忍 ±1s 漂移，不做跨机对时）
    const children = node.children ?? [];
    if (!children.length) return this.invoke(node, left(), [], parentSignal);   // 叶子：带 deadline 调用
    const alloc = this.allocate(children, left());      // ① 按权重分配（含 must 抢 may）
    const planned = [...alloc]; const results = [];
    for (const [i, c] of children.entries()) {          // 按声明顺序：前序省下的留给后序（② 剩余动态回收）
      const rest = planned.slice(i).reduce((s, a) => s + a, 0);
      const mine = Math.max(0, planned[i] + Math.max(0, left() - rest));   // 前面没用完的份额并进来
      const t0 = performance.now();
      results[i] = await this.run(c, mine, parentSignal);
      this.log.push({ key: c.key, alloc: Math.round(alloc[i]), used: Math.round(performance.now() - t0) });
    }
    if (node.call) return this.invoke(node, left(), results, parentSignal);   // 节点自身调用：吃剩余预算
    return results;
  }
  allocate(children, budget) {
    const weights = children.map(c => c.weight ?? 1);   // ① 预算分配比例声明（权重配置化）
    const total = weights.reduce((s, w) => s + w, 0);
    const alloc = weights.map(w => budget * w / total);
    // ③ 关键子调用保障：must 分到的低于下限 → 从 may 的份额里按比例匀（优先级分配）
    for (const [i, c] of children.entries()) {
      if (c.criticality !== 'must' || !c.min || alloc[i] >= c.min) continue;
      const need = c.min - alloc[i];
      const donors = children.map((d, j) => (d.criticality !== 'must' && !d.min ? j : -1)).filter(j => j >= 0 && alloc[j] > 0);
      const pool = donors.reduce((s, j) => s + alloc[j], 0);
      if (pool < need) throw new BudgetExhausted(c.key);  // 抢不来：预算耗尽
      for (const j of donors) alloc[j] -= need * alloc[j] / pool;
      alloc[i] += need;
    }
    return alloc;
  }
  invoke(node, ms, results, parentSignal) {
    const budget = Number.isFinite(ms) ? Math.max(1, Math.round(ms)) : 1;   // AbortSignal.timeout 只收整数
    const signal = parentSignal ? AbortSignal.any([parentSignal, AbortSignal.timeout(budget)])   // 父节点的截止时间往下传
      : AbortSignal.timeout(budget);
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new BudgetExhausted(node.key)), budget); });
    return Promise.race([
      Promise.resolve().then(() => node.call(node, results, { signal, budget })),   // 协作式：被调方定期看 signal
      timeout,                                          // 兜底：到点不等它
    ]).finally(() => clearTimeout(timer));
  }
}
class BudgetExhausted extends Error {
  constructor(key) { super(`BUDGET_EXHAUSTED: ${key}`); this.key = key; }
}
```

**评分点**:
- 树形权重分配（子节点预算按权重——NODE-642 预算制进阶）。
- 剩余动态回收（前序完成后重分配）。
- 关键子调用抢占（must 抢 may 预算——优先级分配）。
- 分配日志（调参依据）。

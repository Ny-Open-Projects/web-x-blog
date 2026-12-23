---
title: [NODE-862] 笔试题——实现连接池隔离策略（快慢池 + 动态调整）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-862：手写池隔离

**需求与边界**：
- 需求：池隔离（NODE-643）——① 快慢池分离（快接口/慢查询独立池——NODE-643）；② 动态池大小（慢池压力 → 快池扩容——NODE-834 弹性）；③ 池间借用（快池空闲时借给慢池——资源利用率）；④ 全局容量校验（NODE-699）。
- 边界：① 池间借用的归还（借出连接归还原池——不永久迁移）；② 慢池饱和的降级（慢查询排队——NODE-639 快速失败）；③ 池配置热更（NODE-663）。

**答**：
```javascript
const FAST_RESERVE = 2;                                  // 快池至少给快接口留的连接数
class IsolatedPools {
  constructor({ fast = { max: 20 }, slow = { max: 5 }, acquireTimeoutMs = 2000 } = {}) {   // 快慢池各自的连接上限（NODE-643）
    this.acquireTimeoutMs = acquireTimeoutMs;
    for (const [name, cfg] of Object.entries({ fast, slow }))
      this[name] = { name, max: cfg.max, inUse: 0, waiting: 0, waiters: [] };
  }
  idle(pool) { return pool.max - pool.inUse; }
  updateLimits({ fast, slow } = {}) {                   // 池配置热更（NODE-663）
    if (fast) this.fast.max = fast.max ?? fast;
    if (slow) this.slow.max = slow.max ?? slow;
  }
  waitForSlot(pool, ms) {
    return new Promise((resolve) => {
      const wake = () => { clearTimeout(timer); resolve(); };
      const timer = setTimeout(() => { pool.waiters = pool.waiters.filter((w) => w !== wake); resolve(); }, ms);
      pool.waiters.push(wake);
    });
  }
  acquire(pool, sql, waitMs = this.acquireTimeoutMs) {
    const start = Date.now();
    const attempt = async () => {
      while (pool.inUse >= pool.max) {                   // 池满：排队等空位，等到超时还不回就快速失败（NODE-639）
        const left = waitMs - (Date.now() - start);
        if (left <= 0) throw new Error(`POOL_BUSY:${pool.name}`);
        pool.waiting++;
        try { await this.waitForSlot(pool, left); } finally { pool.waiting--; }
      }
      pool.inUse++;
      try { return await runWithConnection(sql, pool.name); }
      finally { pool.inUse--; pool.waiters.shift()?.(); }   // 还连接：唤醒排队的
    };
    return attempt();
  }
  async query(sql, { kind = classify(sql) } = {}) {       // 分类路由（NODE-643）
    const pool = kind === 'fast' ? this.fast : this.slow;
    try { return await this.acquire(pool, sql); }
    catch (e) {
      if (pool === this.slow && this.idle(this.fast) > FAST_RESERVE) {   // 慢池满了、快池有空余：借一个快池连接给这条慢查询
        this.fast.borrowed = (this.fast.borrowed ?? 0) + 1;
        return this.acquire(this.fast, sql);             // 用完就还：只是这一次查询走快池的连接，不永久迁移
      }
      throw e;
    }
  }
  rebalance(cap = dbCapCheck()) {                        // 动态调整（NODE-834）
    const pressure = this.slow.waiting / this.slow.max;
    if (!(pressure > 0.8)) return null;
    const room = Math.max(0, cap - (this.fast.max + this.slow.max));   // 全局容量校验（NODE-699）：所有池加起来不能超过数据库给的上限
    if (room > 0) { this.slow.max += Math.min(2, room); return { action: 'expand-slow', by: Math.min(2, room) }; }
    if (this.idle(this.fast) > FAST_RESERVE) { this.fast.max--; this.slow.max++; return { action: 'fast-to-slow', by: 1 }; }   // 全局没余量：快池让一个给慢池，总量不变
    alert({ type: 'POOL_CAP_REACHED', cap });            // 两边都没余量：只能告警（下游容量到顶）
    return null;
  }
}
```

**评分点**:
- 快慢池分类路由（NODE-643 池隔离）。
- 池间借用 + 归还（资源利用率——不永久迁移）。
- 动态扩容 + 全局校验（NODE-699/NODE-834）。
- 快速失败语义（NODE-639）。

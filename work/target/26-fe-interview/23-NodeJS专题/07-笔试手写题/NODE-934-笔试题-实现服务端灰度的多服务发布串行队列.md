---
title: [NODE-934] 笔试题——实现多服务发布串行队列（互斥 + 插队）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-934：手写发布队列

**需求与边界**：
- 需求：发布队列（SCN-934/ENG-276）——① 同服务互斥（串行队列——ENG-276）；② hotfix 插队（灰度收口——SCN-934）；③ 跨服务并行（不同服务可并行——OPS-214）；④ 队列死锁检测（SCN-934）。
- 边界：① 互斥的粒度（per 服务——OPS-214 隔离）；② 插队的审计（OPS-220）；③ 死锁的检测周期（SCN-934）。

**答**：
```javascript
class ReleaseQueue {
  // per 服务一把队列（OPS-214 隔离）：同服务串行，不同服务并行
  constructor() { this.queues = new Map(); this.running = new Map(); this.runners = new Map(); }
  #q(app) { if (!this.queues.has(app)) this.queues.set(app, []); return this.queues.get(app); }
  enqueue(plan) {                                      // hotfix 插队（SCN-934）
    const q = this.#q(plan.app);                         // 队列要先建好并留在 Map 里：否则每次拿到的都是新数组，永远排不进队
    if (plan.hotfix) {
      graySettle(this.running.get(plan.app));          // 灰度收口（SCN-934）
      q.unshift(plan); audit({ insert: 'hotfix', plan: plan.id });   // 插队的审计（OPS-220）
    } else q.push(plan);
    return this;
  }
  // 同服务互斥（ENG-276）：同服务的执行器只有一个，前一个跑完才轮到下一个
  async run(app, exec) {
    if (this.runners.has(app)) return this.runners.get(app);
    const runner = (async () => {
      for (let plan; (plan = this.#q(app).shift());) {
        this.running.set(app, plan);
        try { await exec(plan); } finally { this.running.delete(app); }
      }
    })();
    this.runners.set(app, runner);
    try { await runner; } finally { this.runners.delete(app); }
  }
  deadlockCheck() {                                    // 周期检测（SCN-934）
    const all = [...this.queues.values()].flat().concat([...this.running.values()]);
    const byId = new Map(all.map(p => [p.id, p]));    // 计划之间靠 waitsFor 互相等待（可以跨服务队列）
    for (const p of all) {                             // 沿 waitsFor 走，走回走过的节点就是环
      const seen = new Set(); let cur = p;
      while (cur?.waitsFor) {
        if (seen.has(cur.id)) { alert({ type: 'QUEUE_DEADLOCK', at: cur.id }); break; }
        seen.add(cur.id); cur = byId.get(cur.waitsFor);
      }
    }
  }
}
```

**评分点**:
- per 服务互斥队列（ENG-276）。
- hotfix 插队 + 灰度收口（SCN-934）。
- 死锁检测周期（SCN-934）。
- 审计（OPS-220）。

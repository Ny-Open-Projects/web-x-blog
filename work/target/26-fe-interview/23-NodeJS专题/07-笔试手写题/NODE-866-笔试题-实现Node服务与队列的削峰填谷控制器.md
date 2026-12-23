---
title: [NODE-866] 笔试题——实现削峰填谷控制器（队列积压自适应消费）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-866：手写削峰控制器

**需求与边界**：
- 需求：削峰填谷（NODE-856/NODE-693）——① 积压监控（队列深度——NODE-693）；② 自适应消费并发（积压大 → 扩消费 worker——NODE-834 弹性）；③ 下游保护（消费限流——NODE-736）；④ 消费优先级（NODE-693 保底）。
- 边界：① 扩消费的下游校验（NODE-699）；② 积压告警（NODE-647 ETA——预估清空时间）；③ 优先级饥饿防御（NODE-693）。

**答**：
```javascript
const LOW_PRIORITY_FLOOR = 0.1;                        // 低优先级保底份额（NODE-693）：高峰期也不被饿死
class BackpressureController {
  constructor({ baseWorkers = 4, scaleCooldownMs = 60_000 } = {}) { this.baseWorkers = baseWorkers; this.scaleCooldownMs = scaleCooldownMs; this.lastScaleAt = 0; }
  coolingDown() { return Date.now() - this.lastScaleAt < this.scaleCooldownMs; }   // 冷却（OPS-237 抖动防御）
  async tick() {
    const depth = await queue.depth();                  // 积压监控（NODE-693）
    const etaMs = depth / consumerThroughput() * 1000;  // ETA（NODE-647）：吞吐是「条 / 秒」，换成毫秒再比
    if (etaMs > 2 * 3600_000) await alert({ type: 'QUEUE_BACKLOG', depth, etaMs });   // 积压告警
    if (this.coolingDown()) return { depth, etaMs, desiredWorkers: workers, cooled: true };
    const safe = await downstreamSafe();                // 下游容量校验（NODE-699）：异步的，要等
    const desiredWorkers = Math.max(this.baseWorkers, Math.min(Math.ceil(depth / 1000), safe));   // 自适应（NODE-834）：下限是基础并发，上限是下游能给的
    if (desiredWorkers > workers) await scaleWorkers(desiredWorkers);   // 扩消费（下游保护限流——NODE-736）
    else if (depth < 100 && workers > this.baseWorkers) await scaleWorkers(this.baseWorkers);   // 缩
    else return { depth, etaMs, desiredWorkers };
    this.lastScaleAt = Date.now();
    await reserveWorkers('low', Math.max(1, Math.ceil(workers * LOW_PRIORITY_FLOOR)));   // 优先级保底
    return { depth, etaMs, desiredWorkers };
  }
}
```

**评分点**:
- 积压监控 + ETA（NODE-647）。
- 自适应消费并发（NODE-834 弹性）。
- 下游保护限流 + 全局校验（NODE-736/NODE-699）。
- 优先级保底（NODE-693）。

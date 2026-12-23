---
title: [NODE-732] 笔试题——实现熔断器三态机（滑动窗口 + 半开探测）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-732：手写熔断器

**需求与边界**：
- 需求：三态熔断器（NODE-669）——① 滑动窗口失败率统计（含慢调用计入失败——慢也算）；② 最小样本（样本少不熔断）；③ half-open 并发探测（2 个试探请求）；④ fallback 集成 + 事件（状态变迁告警——OPS-276 纪律）。
- 边界：① 滑动窗口实现（环形桶按时间衰减——非全量计数）；② half-open 期间新请求拒绝（只有探测通过——不风暴）；③ 状态变迁持久（进程重启保留——Redis 状态，可选）。

**答**：
```javascript
class CircuitBreaker {
  constructor(fn, { threshold = 0.5, minSamples = 20, halfOpenMax = 2, slowMs = 3000, openMs = 30_000 } = {}) {
    this.fn = fn; Object.assign(this, { threshold, minSamples, halfOpenMax, slowMs, openMs });
    this.state = 'closed'; this.probing = 0; this.buckets = new Map();   // 桶：秒级时间片 → {ok, fail, slow}
  }
  async call(...args) {
    if (this.state === 'open') throw new CircuitOpen();      // 快速失败（fallback 由调用方配）
    if (this.state === 'half-open' && this.probing >= this.halfOpenMax)
      throw new CircuitOpen();                         // half-open 并发限制
    if (this.state === 'half-open') this.probing++;
    const start = Date.now();
    try {
      const r = await this.fn(...args);
      this.record(Date.now() - start > this.slowMs ? 'slow' : 'ok');   // 慢也算失败
      this.maybeTrip();
      return r;
    } catch (e) { this.record('fail'); this.maybeTrip(); throw e; }
    finally { if (this.state === 'half-open') this.probing--; }
  }
  record(kind) {                                       // 滑动窗口：按秒分桶，只留最近 10s
    const sec = Math.floor(Date.now() / 1000);
    const b = this.buckets.get(sec) ?? { ok: 0, fail: 0, slow: 0 };
    b[kind]++;
    this.buckets.set(sec, b);
    for (const k of this.buckets.keys()) if (k < sec - 10) this.buckets.delete(k);
  }
  maybeTrip() {
    const { total, fail, slow } = windowStats(this.buckets, 10_000);
    if (this.state === 'half-open') {                  // 探测期：有一次失败就重新打开，凑够探测数且都通过才恢复
      if (fail + slow > 0) this.trip();
      else if (total >= this.halfOpenMax) { this.state = 'closed'; emit('closed'); }
      return;
    }
    if (total < this.minSamples) return;               // 样本少不熔断
    if ((fail + slow) / total > this.threshold) this.trip();
  }
  trip() {
    this.state = 'open'; emit('open');                 // 状态变迁事件（可观测——降级联动 NODE-690）
    setTimeout(() => {                                 // 冷却后进入试探窗口
      this.state = 'half-open'; this.probing = 0; this.buckets.clear();   // 探测期只用探测请求的样本
    }, this.openMs);
  }
}
// 统计最近 windowMs 内各桶的样本
function windowStats(buckets, windowMs) {
  const from = Math.ceil((Date.now() - windowMs) / 1000);
  const stats = { ok: 0, fail: 0, slow: 0 };
  for (const [sec, b] of buckets) if (sec >= from) for (const k in stats) stats[k] += b[k];
  stats.total = stats.ok + stats.fail + stats.slow;   // 总样本数
  return stats;
}
```

**评分点**:
- 滑动窗口桶统计（时间片衰减——非全量计数）。
- 慢调用计入失败（slowMs——慢=失败语义）。
- 最小样本 + half-open 并发探测限制（恢复验证不风暴——NODE-669）。
- 状态变迁事件（可观测——降级联动 NODE-690）。

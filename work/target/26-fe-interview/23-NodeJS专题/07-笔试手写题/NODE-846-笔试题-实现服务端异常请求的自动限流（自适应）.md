---
title: [NODE-846] 笔试题——实现自适应限流（BBR 拥塞思想 + 自动调整）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-846：手写自适应限流

**需求与边界**：
- 需求：自适应限流（NODE-641 进阶）——① BBR 思想（最大吞吐探测——maxQPS × minRT 的窗口容量）；② 自动调整（无需人工配阈值——按实时吞吐自适应）；③ 过载保护（CPU/ELD 超限自动降档——NODE-721 ELD）；④ 平滑调整（限流率突变抖动防御——OPS-237）。
- 边界：① minRT 的估计（滑窗最小 RT——吞吐探测的基准）；② 降档的恢复（负载回落回升——NODE-726）；③ 与固定配额限流的组合（自适应 + 配额——两层）。

**答**：
```javascript
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
class AdaptiveLimiter {
  constructor({ windowSize = 100, eldLimitMs = 100, quota = null } = {}) {
    this.windowSize = windowSize; this.eldLimitMs = eldLimitMs; this.quota = quota;   // quota：前一层固定配额限流（两层限流——NODE-641）
    this.rts = []; this.qps = [];                      // 滑窗样本
    this.cur = 100; this.inflight = 0;
  }
  onRequest(rt) {
    this.rts.push(rt); this.qps.push(windowQPS());
    if (this.rts.length > this.windowSize) { this.rts.shift(); this.qps.shift(); }
    const minRT = Math.min(...this.rts);               // 滑窗最小 RT（BBR 基准）：负载回落后旧样本被挤出窗口，容量自己回升
    const maxQPS = Math.max(...this.qps);
    this.cur = clamp(maxQPS * minRT / 1000, this.cur * 0.8, this.cur * 1.2);   // BBR 容量 = maxQPS × minRT（RT 是毫秒，换成秒）；平滑调整 ±20%（OPS-237 抖动）
    if (this.quota && !this.quota.tryTake()) return { allowed: false, reason: 'QUOTA', retryAfter: 100 };
    this.inflight++;
    if (this.inflight > this.cur || eldP99() > this.eldLimitMs) {   // 过载（NODE-721 ELD）
      this.inflight--;
      return { allowed: false, reason: 'OVERLOAD', retryAfter: 100 };
    }
    return { allowed: true };
  }
  done() { this.inflight = Math.max(0, this.inflight - 1); }
}
```

**评分点**:
- BBR 思想（maxQPS × minRT——无需人工配阈值）。
- 平滑调整（±20%——OPS-237 抖动防御）。
- ELD 联合过载判定（NODE-721 Node 特有）。
- 与固定配额组合声明（两层限流——NODE-641）。

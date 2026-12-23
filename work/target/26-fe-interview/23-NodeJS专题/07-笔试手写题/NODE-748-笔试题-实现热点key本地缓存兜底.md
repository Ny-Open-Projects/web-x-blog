---
title: [NODE-748] 笔试题——实现热点 key 本地缓存兜底（打散 + L1）？
date: 2026-11-21
categories: [Node.js与BFF]
tags: [前端面试, 笔试题, Node.js与BFF]
type: 笔试题
---

## NODE-748：手写热点兜底

**需求与边界**：
- 需求：热点 key 兜底（NODE-689）——① 本地 L1 兜底（热点 key 进 L1——Redis 分片压力转移）；② key 打散（写时 N 份、读随机——单分片压力 ÷N）；③ 热点自动识别（QPS 采样——超阈值 key 进 L1）；④ L1 失效广播（NODE-727）。
- 边界：① 热点识别的滑动窗口（近 10s QPS 超阈值——即时性）；② 打散的读一致性（写全写——短暂不一致窗口容忍）；③ L1 容量（热点数量有限——LRU 上限可控）。

**答**：
```javascript
import { LRUCache } from 'lru-cache';

class HotKeyShield {
  constructor({ n = 10, hotThreshold = 1000, windowSec = 10, l1Max = 1000 } = {}) {
    this.n = n; this.hotThreshold = hotThreshold; this.windowSec = windowSec;
    this.qps = new Map();                               // key → 最近 windowSec 秒的每秒请求数
    this.l1 = new LRUCache({ max: l1Max });             // 热点数量有限：LRU 上限可控
  }
  async get(key, loader) {
    if (this.trackHot(key)) {                          // 热点自动识别（滑窗 QPS）
      const l1 = this.l1.get(key);
      if (l1 !== undefined) return l1;                 // L1 兜底（Redis 压力转移）
      const v = await loader(key);
      this.l1.set(key, v, { ttl: 2000 });              // L1 短 TTL（2s——一致性窗口）
      return v;
    }
    const shard = Math.floor(Math.random() * this.n);  // 打散读
    return redis.get(`k:${key}:${shard}`);
  }
  async set(key, value) {
    await Promise.all(Array(this.n).fill(0).map((_, s) =>
      redis.set(`k:${key}:${s}`, value)));             // 写全写（打散一致性）
    this.broadcastInvalid(key);                        // L1 失效广播（NODE-727）
  }
  trackHot(key) {                                      // 滑窗 QPS 识别：最近 windowSec 秒的请求数 ÷ 窗口秒数
    const sec = Math.floor(Date.now() / 1000);
    let b = this.qps.get(key);
    if (!b) this.qps.set(key, b = { sec, win: new Array(this.windowSec).fill(0) });
    const shift = Math.min(sec - b.sec, this.windowSec);   // 时间往前走了几秒，窗口右移几格
    if (shift) { b.win = [...b.win.slice(shift), ...new Array(shift).fill(0)]; b.sec = sec; }
    b.win[this.windowSec - 1]++;
    return b.win.reduce((s, x) => s + x, 0) / this.windowSec > this.hotThreshold;   // QPS 超阈值 → 自动进 L1
  }
  broadcastInvalid(key) {                              // L1 失效广播：本实例先清，再通知其他实例
    this.l1.delete(key);
    redisPub.publish('cache:invalidate', key);         // 其他实例收到后清各自的 L1（NODE-727）
  }
}
```

**评分点**:
- 热点自动识别（滑窗 QPS 超阈值——不靠人工报热点）。
- L1 短 TTL 兜底（2s 一致性窗口——NODE-640 分层 TTL 语义）。
- 打散读写（写全写——单分片压力 ÷N）。
- L1 失效广播（NODE-727 pub/sub 联动）。

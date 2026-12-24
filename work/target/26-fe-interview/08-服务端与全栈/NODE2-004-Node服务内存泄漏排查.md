---
title: [NODE2-004] Node 服务内存缓慢上涨，怎么定位是不是泄漏？
date: 2026-11-28
categories: [Node.js与BFF]
tags: [前端面试, 面试题, Node]
type: 面试题
---

## NODE2-004：Node 服务内存缓慢上涨，怎么定位是不是泄漏？

**答**：
- 先分清三种「上涨」：**正常缓存增长**（有上限或定期清理）、**伪泄漏**（GC 赶不上瞬时流量，流量回落会降）、**真泄漏**（old space 持续单调上涨且 GC 后不降）。判断方法：压一波流量看回落曲线 + 看 GC 后的稳定水位。
- Node 堆结构要懂：new space（SCAVANGE 快回收）/ old space（Mark-Sweep/Compact），泄漏发生在 old space，`--max-old-space-size` 打满后 OOM；但 Buffer/外部内存不进 V8 堆，`process.memoryUsage()` 的 `rss` 与 `heapUsed` 要对照看，rss 涨 heapUsed 不涨 = native/Buffer 泄漏。
- 定位三步：① 监控趋势确认对象类型（heap snapshot 前后 diff，按 constructor 分组看增量）；② 用 `heapdiff`/Chrome DevTools 取两张快照对比，重点看「新增且未释放」的闭包上下文、数组、Map/Set；③ 对可疑引用做代码层归因（事件监听器没解绑、定时器持有、全局 Map 当缓存没清理、闭包捕获大对象）。
- 常见惯犯：全局数组做缓存无 TTL；`EventEmitter` 监听器累计（`MaxListenersExceededWarning` 就是信号）；定时器未 clear；流未销毁；闭包把整个请求上下文挂在全局。
- 修复与预防：给缓存加 TTL/LRU 上限；监听器用 `once` 或显式 off；CI/压测里加「稳定性回归」长跑用例；生产开 `--heapsnapshot-signal=SIGUSR2` 等按需抓快照，不要常开。

```javascript
// 生产按需抓快照 + 粗粒度趋势监控
const v8 = require('v8');
process.on('SIGUSR2', () => {
  v8.writeHeapSnapshot(`./heap-${Date.now()}.heapsnapshot`);  // kill -USR2 <pid>
});
setInterval(() => {
  const m = process.memoryUsage();
  report('mem', {
    rss: m.rss, heapUsed: m.heapUsed, external: m.external,
    gcHeapRatio: m.heapUsed / m.heapTotal,
  });
}, 30_000).unref();
```

**追问**：
- external 涨是什么泄漏？简单说，Buffer/TypedArray 或 native addon，V8 快照看不到，要用 `--trace-gc` 与 llnode。
- 为什么不能生产环境定时全量抓快照？简单说，快照本身几百 MB 且会 STW，等于制造故障。

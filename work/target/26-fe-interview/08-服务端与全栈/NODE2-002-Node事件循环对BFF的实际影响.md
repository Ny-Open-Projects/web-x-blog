---
title: [NODE2-002] Node 事件循环的知识点，在 BFF 生产里怎么真正用上？
date: 2026-11-28
categories: [Node.js与BFF]
tags: [前端面试, 面试题, Node]
type: 面试题
---

## NODE2-002：Node 事件循环的知识点，在 BFF 生产里怎么真正用上？

**答**：
- 面试常考阶段顺序（timers → pending → poll → check/setImmediate → close），但生产要回答的是**它解释了哪些线上现象**，不是背阶段。
- 现象一：CPU 密集操作（大 JSON.stringify、同步加密、正则回溯）阻塞事件循环，P99 飙高而 CPU 利用率不高——解法：拆分（分片处理）、worker_threads、或下沉到独立服务。
- 现象二：`setTimeout(fn, 0)` 与 `setImmediate` 的顺序在同一轮里不保证，但在 I/O 回调内 setImmediate 恒先于 setTimeout——写 BFF 重连/重试逻辑时用 setImmediate 更可预测。
- 现象三：微任务（Promise）在宏任务之间**全部清空**才走下一个宏任务——async 链条里如果互相 await 形成微任务风暴，同样阻塞循环，监控要把「事件循环延迟」作为核心指标（`perf_hooks.monitorEventLoopDelay`）。
- 流量放大场景：一个请求触发一个微任务链，QPS 高时微任务队列堆积——表现为定时器不准、健康检查超时被网关摘除，根因都是单线程被占。
- 实践守则：BFF 里禁用大同步操作（fs.readFileSync、大对象深拷贝）；流式处理大响应（pipe 而不是攒完整 body）；监控事件循环延迟 P99 > 70ms 告警。

```javascript
const { monitorEventLoopDelay } = require('perf_hooks');

// 生产级事件循环延迟监控
const h = monitorEventLoopDelay({ resolution: 10 });
h.enable();
setInterval(() => {
  const p99 = h.percentile(99) / 1e6;          // ns → ms
  if (p99 > 70) {
    report('event_loop_delay', { p99, count: h.count });
  }
  h.reset();
}, 10_000).unref();                            // unref 防止监控定时器阻碍退出
```

**追问**：
- worker_threads 什么场景值得用？——单次 50ms 以上的 CPU 任务；几十毫秒的用分片 yield 更划算。
- 为什么同步读文件危害比同步 CPU 计算更大？——文件 IO 不确定时长，磁盘抖动会直接卡住所有请求。

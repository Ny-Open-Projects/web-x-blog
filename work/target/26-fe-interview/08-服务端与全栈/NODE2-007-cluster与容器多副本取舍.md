---
title: [NODE2-007] cluster 多进程与容器多副本怎么选？进程模型怎么设计？
date: 2026-11-28
categories: [Node.js与BFF]
tags: [前端面试, 面试题, Node]
type: 面试题
---

## NODE2-007：cluster 多进程与容器多副本怎么选？进程模型怎么设计？

**答**：
- 现代默认答案：**容器编排时代优先「一容器一进程」+ K8s 多副本**，cluster 是单机时代的方案——理由是编排系统已提供进程级隔离、探活、自动重启与水平扩容，cluster 的负载均衡（round-robin/accept 分发）与容器调度叠加反而复杂。
- 但 cluster 并没有过时：单机部署、CPU 密集任务就地分片（worker_threads 或 cluster）、以及无法上编排的环境仍是合理选择；判断依据是「谁负责进程生命周期」。
- 一容器一进程的两个细节：容器内存 limit 要给 V8 留余量（V8 堆外内存 + worker），`--max-old-space-size` 要小于容器 limit（建议 75%）；CPU limit 与进程数对齐，避免 GMP 调度抖动。
- 优雅停机是进程模型的核心考点：SIGTERM → 停止接新请求 → 等存量请求排空（带上限超时）→ 关闭连接池 → 退出；K8s 的 `terminationGracePeriodSeconds` 要大于排空上限。漏了这步滚动发布必有 502。
- 健康检查分两级：liveness（进程活着，不查依赖，失败重启）与 readiness（能否接流量，查下游，失败摘流量）——把下游检查放进 liveness 会导致依赖抖动引发雪崩式重启。
- fork 炸弹防护：master 管理的子进程异常退出要指数退避重启，防止 crash loop 打爆宿主机。

```javascript
// 优雅停机模板（K8s 环境）
const server = app.listen(PORT, () => console.log('up'));
let closing = false;
let readyFlag = true;
let lastCheck = Date.now();
process.on('SIGTERM', () => {
  if (closing) return;
  closing = true;
  readyFlag = false;                             // 先摘流量（readiness 503）
  server.close(async () => {                    // 停止接新连接
    await Promise.allSettled([db.close(), mq.close()]);   // 排空后关资源
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 25_000).unref();      // 排空兜底上限
});
// readiness 探针：只查自身与关键下游，轻量且带缓存
app.get('/healthz/ready', (req, res) => {
  res.status(readyFlag && Date.now() - lastCheck < 5000 ? 200 : 503).end();
});
```

**追问**：
- worker_threads 和 cluster 的区别？——线程共享内存适合 CPU 计算分片，cluster 是独立进程隔离故障。
- 滚动发布 502 的根因排查顺序？——先看有无优雅停机，再看 readiness 延迟与网关摘流速度是否匹配。

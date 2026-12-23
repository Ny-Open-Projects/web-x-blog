---
title: "[Q7925] ThreadPoolExecutor默认worker与容量公式"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7925 · ThreadPoolExecutor默认worker与容量公式

> 难度：★★★☆☆（P5） | 标签：ThreadPoolExecutor、max_workers、容量规划、IO密集

**问**：`ThreadPoolExecutor` 默认 `max_workers` 是多少？IO 密集和 CPU 密集分别怎么定线程数/进程数？为什么公式不是硬规则？

**答**：结论：3.12 及以前默认 `min(32, (os.cpu_count() or 1) + 4)`；3.13 起改用 `os.process_cpu_count()`（感知 CPU 亲和性），`ProcessPoolExecutor` 默认也是核数。IO 密集常用 `workers = 核数 × (1 + 等待时间 / 计算时间)` 估算；CPU 密集在 GIL 下多线程无收益，应用进程池且数量约等于可用核数。
- **取舍**：默认值只是保底，不是容量答案：线程过多带来栈内存、切换与下游连接池被打爆；过少则排队尾延迟高。容器里 `os.cpu_count()` 返回宿主核数会高估，要读 cgroup 配额或显式传 `PYTHON_CPU_COUNT` / `-X cpu_count`。
- **实战**：先给显式 `max_workers`，再用压测看 QPS、P99 与队列深度调参；下游是数据库/HTTP 时，线程数别超过连接池上限。

```python
import os
from concurrent.futures import ThreadPoolExecutor

ex = ThreadPoolExecutor()
try:
    default_workers = ex._max_workers
finally:
    ex.shutdown()

expected = min(32, (os.cpu_count() or 1) + 4)
print("cpu_count:", os.cpu_count(), "默认 workers:", default_workers, "公式值:", expected)
assert default_workers == expected

if hasattr(os, "sched_getaffinity"):
    affinity = len(os.sched_getaffinity(0))
    print("亲和核数:", affinity, "| cpu_count:", os.cpu_count())
    assert 0 < affinity <= (os.cpu_count() or 1)

# Little's Law 粗算: 并发数 = 吞吐 QPS x 平均耗时 s
def workers_by_wait(qps, latency_s, compute_s):
    return max(1, int(qps * latency_s) + 1)

print("200 QPS x 50ms 延迟 ->", workers_by_wait(200, 0.05, 0.005), "并发")
assert workers_by_wait(200, 0.05, 0.005) == 11
# 同吞吐下把下游延迟从 10ms 拉到 100ms, 所需并发线性放大
assert workers_by_wait(200, 0.1, 0.005) == 21
```

**追问**：1) 为什么容器里 `os.cpu_count()` 常比配额大？（答：它读宿主机逻辑核数，不受 cgroup quota 限制；要读 `cpu.max` 或 cpuset，3.13 的 `process_cpu_count` 才看亲和） 2) `asyncio` 下还需要线程池吗？（答：需要，阻塞的 C 调用、文件 IO、老库没有异步版，用 `asyncio.to_thread` / `run_in_executor` 隔离，默认线程池也有上限）

## 背诵要点

- 3.12- 默认 `min(32, cpu_count+4)`；3.13 改 `process_cpu_count()` 感知亲和；进程池默认核数。
- IO 密集按等待/计算比估，CPU 密集用进程池；容器要读配额，别信 cpu_count。
- 默认值只是起点，按压测 QPS/P99 与下游连接池上限调。

## 复盘追问

- 服务迁到 2 核配额的容器后 QPS 掉了，`max_workers` 默认还开 68 个线程，问题在哪？（提示：cpu_count 读宿主 64 核，线程超卖 + 下游池被打爆）
- 为什么 Little's Law 估算出的线程数要比 `cpu_count+4` 更贴近真实 QPS？（提示：并发需求由 QPS×延迟决定，与核数无直接绑定）

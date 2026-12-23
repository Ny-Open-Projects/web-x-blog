---
title: "[Q7929] 内核调度单位与Python并行边界"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7929 · 内核调度单位与Python并行边界

> 难度：★★★☆☆（P5） | 标签：操作系统、CFS、调度、GIL、并行

**问**：操作系统调度的是进程还是线程？Linux 的 CFS 按什么调度？为什么 Python 多进程能并行而多线程不能？

**答**：结论：Linux 内核调度的基本单位是任务（task），对应线程；进程至少包含一个线程，线程共享地址空间可被多核同时执行。CFS 按 `vruntime`（按权重折算的已运行时间）红黑树选取最小者运行，权重来自 nice 值，近似“公平分享 CPU”。
- **取舍**：CPython 默认构建有 GIL，同一时刻只允许一个线程执行 Python 字节码，多线程没法把纯 Python 计算铺到多核；多进程各有解释器与 GIL 能真正并行，代价是内存翻倍与 IPC 序列化。线程适合 IO 阻塞重叠（阻塞时释放 GIL）；协程是用户态调度，单线程无内核切换开销但只能协作让出。
- **实战**：CPU 密集用进程池或释放 GIL 的 C 扩展；判断是否受 GIL 限制比较单线程/多线程吞吐；容器里看 cgroup 配额而不是宿主核数。

```python
import os
import threading
import time

print("cpu_count:", os.cpu_count())

if hasattr(os, "sched_getaffinity"):
    aff = os.sched_getaffinity(0)
    print("affinity 核数:", len(aff))
    assert 0 < len(aff) <= os.cpu_count()


def sleeper():
    time.sleep(0.08)


# 1) 两个 sleep 线程: 阻塞释放 GIL, 应重叠
t0 = time.perf_counter()
ths = [threading.Thread(target=sleeper) for _ in range(2)]
for t in ths:
    t.start()
for t in ths:
    t.join()
conc = time.perf_counter() - t0

# 2) 串行基准
t0 = time.perf_counter()
sleeper()
sleeper()
seq = time.perf_counter() - t0
print(f"线程并发 {conc:.3f}s vs 串行 {seq:.3f}s")
assert conc < seq, "阻塞型任务线程应重叠"

# 3) 纯 Python 计算两线程无并行收益 (GIL)
def burn(n):
    x = 0
    for i in range(n):
        x += i * i
    return x

# 小规模演示: 计时两线程总时间, 应与串行接近 (不做严格阈值断言避免机器抖动)
t0 = time.perf_counter()
burn(200000)
burn(200000)
s_serial = time.perf_counter() - t0

t0 = time.perf_counter()
ths = [threading.Thread(target=burn, args=(200000,)) for _ in range(2)]
for t in ths:
    t.start()
for t in ths:
    t.join()
s_thread = time.perf_counter() - t0
print(f"纯计算 串行 {s_serial:.3f}s / 双线程 {s_thread:.3f}s (GIL 下不并行)")
assert s_thread > s_serial * 0.5, "双线程不应比串行快一倍"
print("OS 调度线程(任务); CFS 按 vruntime 公平; CPython GIL 限制多线程并行")
```

**追问**：1) 为什么 `top` 里一个 Python 进程 CPU 能超过 100%？（答：top 的 100% 是单核，多进程或释放 GIL 的扩展在多核并行可到 N×100%） 2) 协程相比线程省了什么、代价是什么？（答：省内核切换与每线程栈内存，代价是阻塞调用会卡住整个事件循环，需要去同步化/线程池桥接）

## 背诵要点

- Linux 调度单位是 task（线程），线程共享地址空间可多核并行；CFS 按 vruntime 公平调度。
- CPython 默认 GIL 使纯 Python 多线程不能吃满多核；多进程可并行但内存与 IPC 成本高。
- IO 用线程/协程，CPU 密集用进程或释放 GIL 的扩展；容器看配额。

## 复盘追问

- 8 核机器上 CPU 密集脚本开 8 个线程仍只跑满 1 核，为什么？（提示：CPython GIL 串行，纯 Python 线程无并行）
- 为什么多线程抓取（IO 密集）有效而多线程解析图片（C 扩展已释放 GIL）也可能有效，但多线程做纯循环不行？（提示：阻塞 IO 与 C 扩展会释放 GIL，纯字节码计算受 GIL 限制）

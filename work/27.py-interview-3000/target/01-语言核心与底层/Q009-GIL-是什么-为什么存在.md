---
title: "[Q009] GIL 是什么，为什么存在"
date: 2026-11-17
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q009 · GIL 是什么，为什么存在

> 难度：★★★☆☆ | 标签：GIL，并发

**问**：请解释 GIL 的设计初衷和基本工作方式。

**答**：GIL 是 CPython 解释器的全局互斥锁，保证同一时刻只有一个线程执行 Python 字节码。它简化了 CPython 内存管理的线程安全实现（引用计数不必每对象加锁）,也让非线程安全的 C 扩展集成变简单。线程切换默认每 5 毫秒(`sys.getswitchinterval()`)由持有线程主动释放，GIL 会在阻塞式 IO 调用前释放。注意 GIL 是 CPython 实现产物，Jython、IronPython 没有。

```python
# file: code/01_语言核心与底层/q009_gil_basics.py
import sys
import threading
import time

counter = 0


def worker(n):
    global counter
    for _ in range(n):
        counter += 1   # 字节码层面是 读-加-写 三步,并不原子


def worker_with_yield(n):
    """读和写之间夹一个让出点(函数调用/IO),丢更新立刻可见。"""
    global counter
    for _ in range(n):
        tmp = counter
        time.sleep(0)             # 主动让出 GIL: 模拟读改写中途被切走
        counter = tmp + 1


def run(fn, per=100_000, workers=4):
    global counter
    counter = 0
    threads = [threading.Thread(target=fn, args=(per,)) for _ in range(workers)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return counter


if __name__ == "__main__":
    print(sys.getswitchinterval())  # 默认 0.005 秒
    print("裸 +=         :", run(worker), "(期望 400000; 3.12 上这个紧循环通常不丢)")
    print("读写之间让出:", run(worker_with_yield), "(远小于 400000 时说明竞态存在)")
```

**追问**：1) GIL 保护了我的数据吗？没有，GIL 只保证字节码不交错，`counter += 1` 这类多字节码操作仍有竞态，共享状态仍需 `threading.Lock`。2) 为什么 CPython 不直接去掉 GIL?引用计数不是原子操作，去掉后要么每次改计数都加锁（太慢），要么放弃引用计数全靠 GC（还要连带解决 C 扩展对 GIL 的隐式依赖）；PEP 703 free-threading 两条路各取一部分：保留引用计数，改成偏向引用计数（本线程的引用走普通指令、跨线程共享才原子），list/dict/set 等容器各配一把轻量锁，分代 GC 仍只管循环引用、不做并发回收。3) GIL 都在什么时机释放？每 5ms(`sys.getswitchinterval()`)的解释器检查点、进入阻塞系统调用(IO/sleep/lock.acquire)之前、以及 NumPy/hashlib/zlib 等大块 C 代码进出时。

## 背诵要点

- GIL 是 CPython 的全局互斥锁，同一时刻只有一个线程执行字节码；默认每 5ms(`sys.getswitchinterval()` 返回 0.005)在检查点切换。
- 它让引用计数无需逐对象加锁，也简化非线程安全 C 扩展的集成；Jython、IronPython 没有 GIL，它是 CPython 实现产物。
- GIL 不等于数据安全：`counter += 1` 是读-加-写多字节码，仍有竞态，共享状态必须自己加 `threading.Lock`；3.12 上裸 `+=` 的紧循环通常观测不到丢失（读改写之间没有切换检查点），但读写之间一有让出点（函数调用、IO、`sleep(0)`）就大量丢失，原子性从来没有语言级保证。

## 复盘追问

- GIL 在哪些阻塞调用前会释放？
- 去掉 GIL 的最大障碍是什么？

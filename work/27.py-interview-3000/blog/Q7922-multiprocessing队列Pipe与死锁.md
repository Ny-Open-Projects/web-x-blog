---
title: "[Q7922] multiprocessing队列Pipe与死锁"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7922 · multiprocessing队列Pipe与死锁

> 难度：★★★☆☆（P5） | 标签：multiprocessing、Queue、Pipe、死锁

**问**：`multiprocessing.Queue`、`Pipe`、`SimpleQueue` 该选哪个？为什么先 `pool.join()` 再取队列会死锁？

**答**：结论：`Queue` 是管道 + 锁 + 后台 feeder 线程，支持多生产者多消费者，可靠但有拷贝与线程开销；`SimpleQueue` 去掉缓冲和 feeder，直接用锁保护管道读写，接口更少、大对象写入会阻塞调用方；`Pipe(duplex=False)` 最轻，适合一对一点对点，双向用 `duplex=True`。
- **取舍**：子进程把结果写满 Queue 缓冲区后会阻塞在 put；父进程若先 `pool.join()` 等子进程结束，子进程等父进程消费，父进程等子进程退出，双向等待即死锁。正确顺序是先消费（或先 close/join 子进程再 get 直到队列空），并在 `join()` 前清空队列。
- **实战**：多进程写结果用 Queue 并保证父进程先读；点对点用 Pipe；大数组用共享内存或临时文件，Queue 传大对象会走 pickle 拷贝，慢且占内存。

```python
import multiprocessing as mp


def worker(q, name):
    for i in range(3):
        q.put(f"{name}-{i}")


def child(conn):
    conn.send("ping")
    assert conn.recv() == "pong"
    conn.close()


def main():
    ctx = mp.get_context("spawn")
    q = ctx.Queue()
    ps = [ctx.Process(target=worker, args=(q, f"p{i}")) for i in range(2)]
    for p in ps:
        p.start()
    # 正确顺序: 先取完队列, 再 join
    got = [q.get(timeout=10) for _ in range(6)]
    for p in ps:
        p.join(timeout=10)
        assert p.exitcode == 0
    q.close()
    print("Queue 收到:", sorted(got))
    assert len(got) == 6
    assert sum(1 for x in got if x.startswith("p0")) == 3

    parent_conn, child_conn = ctx.Pipe()
    c = ctx.Process(target=child, args=(child_conn,))
    c.start()
    assert parent_conn.recv() == "ping"
    parent_conn.send("pong")
    c.join(timeout=10)
    assert c.exitcode == 0
    parent_conn.close()
    child_conn.close()
    print("Pipe 双向通信通过")


if __name__ == "__main__":
    main()
```

**追问**：1) 为什么 `q.empty()`/`q.qsize()` 在多进程下不可靠？(答：基于信号量与时间窗口的实现，查询与使用之间可能被其他进程改变；用 `get(timeout=...)` 捕获 `queue.Empty` 更可靠) 2) 子进程通过 Queue 传大 numpy 数组慢在哪？(答：要 pickle 序列化再经管道拷贝，内存翻倍；用 SharedMemory 传，或传文件路径/临时文件) 3) `spawn` 下为什么函数和参数必须可 pickle？(答：新进程通过 pickle 还原入口与参数，lambda、局部函数、不可 pickle 对象都会失败)

## 背诵要点

- Queue 有 feeder 线程与缓冲，多对多；SimpleQueue 无缓冲更简单；Pipe 点对点最轻。
- 先 join 再取队列会死锁（子进程 put 阻塞 ↔ 父进程等 join）；先消费再 join。
- `space/empty/qsize` 不可靠用 timeout get；大对象别走 Queue，用 SharedMemory/文件。

## 复盘追问

- 多进程任务数较多时程序卡住 CPU 0%，最可能是什么？（提示：队列写满、父进程在 join 而非消费，形成死锁）
- 为什么在 spawn 模式下把子进程目标写成 lambda 直接报错？（提示：spawn 需要 pickle 目标函数与参数，lambda 不可 pickle）

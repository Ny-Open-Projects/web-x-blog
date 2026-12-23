---
title: "[Q7911] threading.local与contextvars隔离边界"
date: 2026-12-23
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7911 · threading.local与contextvars隔离边界

> 难度：★★★☆☆（P5） | 标签：threading.local、contextvars、asyncio、上下文隔离

**问**：多线程里用 `threading.local` 隔离请求上下文，搬到 asyncio 为什么就串了？`contextvars` 如何隔离到每个 Task？

**答**：结论：`threading.local` 按线程隔离；asyncio 在单线程里并发跑多个协程，同一线程共享同一份 local，请求 A 写入的 `request_id` 请求 B 读得到，trace 全串。`contextvars.ContextVar` 读取的是当前 context 里的值；创建 Task 时会复制父 context，每个 Task 之后 `set` 各改各的副本，互不影响。
- **取舍**：`ContextVar` 跨线程、跨协程语义一致，还能配合 `copy_context()` 传给线程池；代价是库代码要显式用 `copy_context().run` 传播，用 `asyncio.to_thread` 时注意它默认复制了调用方 context。`threading.local` 适合每线程真实的连接、缓冲区等绑定 OS 线程的资源。
- **实战**：结构化日志/链路 trace id 用 `ContextVar`，中间件设一次、视图和下游库只读；每线程连接对象用 `threading.local` 或连接池，不要混用。

```python
import asyncio
import contextvars
import threading

request_id = contextvars.ContextVar("request_id", default="-")
thread_name = threading.local()


async def handle(name):
    request_id.set(name)
    thread_name.who = name
    await asyncio.sleep(0.01)
    # ContextVar: 每个 Task 的副本互不干扰
    assert request_id.get() == name
    # threading.local: 同一线程里被最后一个 set 覆盖
    return name, request_id.get(), thread_name.who


async def main():
    res = await asyncio.gather(*(handle(f"req{i}") for i in range(3)))
    print("Task 结果:", res)
    assert all(r[1] == r[0] for r in res), "ContextVar 应按 Task 隔离"
    assert len({r[2] for r in res}) == 1, "threading.local 在单线程内被覆盖"

    # 线程池里默认不自动传播 ContextVar, 用 copy_context 显式带过去
    request_id.set("parent")
    ctx = contextvars.copy_context()
    got = await asyncio.to_thread(lambda: (request_id.get(), ctx.run(request_id.get)))
    print("to_thread 默认复制:", got)
    assert got == ("parent", "parent")


asyncio.run(main())
```

**追问**：1) 为什么在中间件里 `request_id.set()` 之后不 reset 会污染后续请求？(答：中间件若在 Task 内复用 context，set 的值留到下一次；用 `token = set(); try ... finally: reset(token)` 恢复) 2) 用 `ThreadPoolExecutor.submit` 提交的函数能自动拿到 ContextVar 吗？(答：不能，submit 不复制 context；要在提交时 `ctx = copy_context(); executor.submit(ctx.run, fn)` 显式传播)

## 背诵要点

- `threading.local` 按线程隔离；asyncio 单线程多协程会共享，请求上下文互串。
- `ContextVar` 按 context 隔离，Task 创建时复制父 context；set/reset 成对使用。
- 线程池不自动传播，需 `copy_context().run`；连接等 OS 线程资源用 local，trace id 用 ContextVar。

## 复盘追问

- 把 Flask 里的 `threading.local` 请求用户信息迁移到 FastAPI 异步接口后，日志里 A 用户看到 B 用户数据，为什么？（提示：单线程多协程共享 local，需换 ContextVar）
- 为什么 `ContextVar` 一定要 `reset(token)` 而不是直接再 `set(None)`？（提示：reset 恢复上层上下文且能检测跨 context 误用，直接 set 会覆盖别人设置的值）

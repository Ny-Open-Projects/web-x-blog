---
title: "[Q5505] asyncio timeout 上下文管理器的嵌套/重入语义"
date: 2026-11-18
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5505 · asyncio timeout 上下文管理器的嵌套/重入语义

> 难度：★★★☆☆ | 标签：asyncio, timeout，取消语义

**问**：`async with asyncio.timeout(3)` 嵌套在另一个 timeout 里，超时预算怎么算？同一个 timeout 对象能不能重入（退出后再进）？超时后块内代码「还差一点就完成」时，外层还能拿到结果吗？TimeoutError 和 CancelledError 在嵌套下怎么区分归属？

**答**：结论：1) **嵌套=各管各的预算**：内层 timeout(1) 在外层 timeout(3) 里，内层先到就先抛 TimeoutError(在内层的 `__aexit__` 处理)，外层剩余预算继续；外层先到时取消会**穿透内层**，内层 `__aexit__` 看到的是外部取消而非自己的超时，正确地把 CancelledError 透传，不会错转成 TimeoutError，这就是 3.11 timeout 相对 wait_for 的核心修复（用取消原因区分「谁的取消」）。2) **重入是禁止的**：一个 timeout 上下文对象退出后复用（再 `async with` 同一对象）行为未定义/报错；要多次计时就重新创建。3) 「差一点完成」：超时引发的取消到达后，若协程吞了 CancelledError 并强行 return，`__aexit__` 拿不到任何异常，就**放弃超时转换、接受结果**（3.12 实测 `asyncio.run` 直接返回被吞取消后的那个返回值）：结果能拿到，但这属于「吞取消」反模式，超时对它完全失效，外层的取消语义也被破坏。4) 归属判定靠**取消计数与原因**：timeout 进入时记录当前任务的取消计数（`cancelling()`），超时发 cancel 后，退出时只有「`uncancel()` 之后计数不高于进入时的值，且异常正是 CancelledError」才把它转成 TimeoutError——计数未变化表示没有新的外部取消，这次取消是 timeout 自己发的；若块内把取消吞了，`__aexit__` 什么也做不了，所以超时防不住吞取消，只能靠代码规范（不吞 CancelledError）。实战：重试循环里每轮 attempt 用独立 timeout 包裹（新建对象），总预算在外层；不要试图复用同一个 timeout 做分段预算。

```python
# 基线:Python 3.11+。标准库直接运行。
import asyncio

async def slow(ms: int) -> str:
    await asyncio.sleep(ms / 1000)
    return f"done in {ms}ms"

async def nested() -> None:
    try:
        async with asyncio.timeout(0.2) as outer:     # 外层总预算
            try:
                async with asyncio.timeout(0.05):     # 内层小预算
                    await slow(100)                    # 会被内层超时打断
            except TimeoutError:
                left = outer.when() - asyncio.get_running_loop().time()
                print(f"内层超时,外层预算还剩约 {left * 1000:.0f}ms")
                await slow(50)                         # 外层内继续,50ms < 剩余
    except TimeoutError:
        print("外层超时")

async def swallow_demo() -> str:
    async with asyncio.timeout(0.05):
        try:
            await slow(100)
        except asyncio.CancelledError:
            return "吞取消强行返回"                     # 反模式:超时对它完全失效
    return "正常返回"

asyncio.run(nested())
print("swallow_demo 返回:", asyncio.run(swallow_demo()),
      "<- 取消被吞后 __aexit__ 拿不到异常, 只能接受结果")
```

**追问**：
1) timeout 是怎么区分「我的取消」和「外部取消」的？进入时用 `asyncio.current_task().cancelling()` 记录基线，自己超时就 `task.cancel()`，退出时对比计数：计数涨且是自己发的 → 转 TimeoutError；是外部发的 → 透传 CancelledError。这就是为什么必须放在 task 里运行。
2) timeout 能不能「续期」？能：`timeout_handle.reschedule(when)`（对 ctx 对象调用）可以把截止时间往后推，流式场景「每次收到数据就顺延」的标准做法；但 reschedule 到过去等于立即超时。
3) 和 wait_for 的语义差异清单？wait_for 包整个 awaitable(每次新建 Task，超时后原协程可能已跑完)，timeout 是作用域式（块内所有 await 共享预算、不用重复包）、能 reschedule、嵌套归属清晰；迁移新代码一律 timeout，wait_for 只留在「单调用一次性预算」旧代码里。

## 背诵要点
- 嵌套 timeout 各管各预算，外层取消穿透内层时内层透传 CancelledError 而非误转 TimeoutError。
- 同一 timeout 对象禁止重入复用，多次计时必须新建，重试每轮 attempt 独立包裹。
- timeout 用 cancelling() 取消计数判定归属：计数未变化且异常是 CancelledError 才转成 TimeoutError；取消被吞时 timeout 无能为力，只能接受结果。

## 复盘追问
- 嵌套下 timeout 如何区分自己的取消与外部取消，为何必须运行在 task 里？
- 块内吞掉 CancelledError 强行返回结果时，为什么外层取消语义已被破坏？

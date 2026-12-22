---
title: "[Q5775] asyncio.set_debug：慢回调日志、幽灵异常与调试模式的开销边界"
date: 2026-11-25
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5775 · asyncio.set_debug：慢回调日志、幽灵异常与调试模式的开销边界

> 难度：★★★★☆（P6） | 标签：asyncio、debug 模式、慢回调、未消费异常、诊断

基线：CPython 3.12.2，纯标准库；在 debug 模式下实测同步阻塞事件循环的慢回调日志，以及 fire-and-forget 任务的未消费异常捕获。

**问**：一个 asyncio 服务的 P99 延迟每天抖几个尖刺，日志却毫无异常。老手说「把 debug 开起来跑一段」，团队没人用过：`asyncio.run(main(), debug=True)` 到底会多检查什么？线上能一直开着吗？另一个更头疼的问题：某个任务抛了异常但没人 `await` 它，异常静默蒸发，只在 GC 时偶尔打一行没人看的日志，debug 模式能把「幽灵异常」变成可处理的信号吗？

**答**：

- **结论**：`debug=True` 打开三类检查：① **慢回调日志**：每个回调/任务步进超过 `loop.slow_callback_duration`（默认 0.1s）就在 asyncio logger 打 「Executing <Task ...> took X seconds」，注意它测量的是**单次同步段**（从调度到下一次 yield），协程里 `time.sleep(0.05)` 这类同步阻塞正是它要抓的元凶；② **未消费异常显式化**：Task 的异常没人取时走 `loop.call_exception_handler`，debug 模式下日志附带完整的协程来源与创建位置，且协程对象未被 await 时（`coroutine was never awaited`）会有 RuntimeWarning；③ **线程安全校验**：从非事件循环线程调用非线程安全的 API(如直接改 loop 状态)会立即报错而不是依赖未定义行为。幽灵异常的正确接法是给 loop 设置自定义 `exception_handler`，把 ctx 里的 exception 落到监控，不依赖 GC 日志的运气。
- **取舍**：debug 模式有真实开销：任务创建/销毁的栈回溯采集、每步进的计时检查，官方描述是「显著开销」，压测/性能验证必须关掉（默认就是关的）。推荐节奏：平时 debug=False；排障期在灰度/单实例上开 debug 收集一两天；生产常态用 `slow_callback_duration` 的替代方案，自己包一层耗时埋点，只监控不采集栈。另外 `asyncio.run(main(), debug=True)` 只影响该次运行，想全局开关可用环境变量 `PYTHONASYNCIODEBUG=1`（不改代码即可复现现场）。
- **实战**：尖刺复盘：开 debug 后 asyncio logger 立刻抓到 「Executing <Task ...> took 0.312s」，栈指向一段同步的 JSON 大对象序列化（卡在事件循环线程）。修复：序列化移到 `asyncio.to_thread`，尖刺消失。幽灵异常：给 loop 挂了自定义 handler，把 `ctx["exception"]` 上报到错误平台并带 task 名（`task.get_name()`），原来「偶发掉任务不知道」的 case 全部现形；规范更新：fire-and-forget 任务必须挂 done_callback 消费异常（或统一走 helper 函数提交）。

下面在 debug 模式下实测：同步阻塞的慢回调日志、未消费异常走 exception_handler 的确定性捕获。

```python
# debug 模式: 慢回调日志 + 幽灵异常的显式捕获
import asyncio
import gc
import logging
import time

records = []
handler = logging.Handler()
handler.emit = lambda rec: records.append(rec.getMessage())
logger = logging.getLogger("asyncio")
logger.addHandler(handler)
logger.setLevel(logging.WARNING)

async def blocking_step():
    time.sleep(0.05)                    # 同步阻塞事件循环 -> debug 下必然被抓

async def ghost():
    raise ValueError("fire-and-forget 无人消费")

async def main():
    loop = asyncio.get_running_loop()
    loop.slow_callback_duration = 0.02  # 调低阈值便于演示

    seen = []
    loop.set_exception_handler(lambda l, ctx: seen.append(ctx))

    await blocking_step()
    t = asyncio.create_task(ghost(), name="ghost-task")
    await asyncio.sleep(0.02)           # 任务跑完, 异常无人取
    del t
    gc.collect()                        # 触发 Task.__del__ -> call_exception_handler
    await asyncio.sleep(0.02)
    return seen

seen = asyncio.run(main(), debug=True)

slow_logs = [m for m in records if "took" in m]
print("[1] 慢回调日志:", slow_logs[:1])
assert slow_logs, "debug 模式应记录超过阈值的同步阻塞"
assert "0.05" in slow_logs[0] or "took" in slow_logs[0]

ghost_ctx = [c for c in seen if isinstance(c.get("exception"), ValueError)]
print("[2] 幽灵异常进入 handler:", [str(c["exception"]) for c in ghost_ctx])
assert ghost_ctx, "未消费异常应进入 exception_handler"

# 复现现场: 不改代码用环境变量开 debug
import os
print("[3] PYTHONASYNCIODEBUG 环境变量当前值:", repr(os.environ.get("PYTHONASYNCIODEBUG")))
assert os.environ.get("PYTHONASYNCIODEBUG") in (None, "1")

print("[4] 结论: 排障开 debug 抓同步阻塞与幽灵异常; 压测关闭; 常态用自定义 handler 兜异常")
```

**追问**：1) 为什么「协程里 await asyncio.sleep(0.05)」不会被慢回调抓到，而 `time.sleep(0.05)` 会？慢回调测的是**单次调度内的同步执行段**：`await asyncio.sleep` 会立即挂起让出循环，05 秒的等待发生在事件循环的定时器里，不占回调时间；`time.sleep` 是同步调用，整个 0.05 秒都卡在事件循环线程的回调里，其他连接全部排队，这正是它监控的对象。推论：尖刺类延迟的排查顺序是先抓「同步阻塞」，再看真正的 IO 慢。

2) `Task exception was never retrieved` 的完整触发链是什么？怎么让它必然可观测？任务结束时异常存在 Task 对象上；只有「异常被取出」（await、add_done_callback 里 result()/exception()）或任务对象被 GC 时（`__del__` 调 `call_exception_handler`）才有下文。GC 时机不确定，所以「偶尔在日志看到」全凭运气。必然可观测的做法：提交 fire-and-forget 任务时统一走 helper，`task.add_done_callback(_consume)`，`_consume` 里取 `task.exception()` 并上报；这样异常路径确定、无 GC 依赖，debug 模式只是额外的保险层。

## 背诵要点

- `debug=True` 三件事：慢回调日志（默认阈值 0.1s，测单次同步段）、幽灵异常显式化、线程安全校验；`PYTHONASYNCIODEBUG=1` 可不改代码复现。
- `await asyncio.sleep` 不算慢回调（等待在定时器里），`time.sleep`/同步 CPU 段才算；压测必须关 debug。
- 幽灵异常确定性捕获：fire-and-forget 任务统一 `add_done_callback` 消费异常，或 loop 自定义 `exception_handler`，不赌 GC 时机。

## 复盘追问

- P99 尖刺但日志无异常，debug 模式第一抓什么？（慢回调日志：事件循环线程里的同步阻塞段，如大对象序列化、同步 IO）
- 为什么幽灵异常「偶尔才出现在日志里」？（依赖 Task 被 GC 时 `__del__` 触发 call_exception_handler，GC 时机不确定；必须显式消费）

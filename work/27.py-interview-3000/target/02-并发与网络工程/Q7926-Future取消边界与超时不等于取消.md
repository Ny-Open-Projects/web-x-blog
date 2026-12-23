---
title: "[Q7926] Future取消边界与超时不等于取消"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7926 · Future取消边界与超时不等于取消

> 难度：★★★☆☆（P5） | 标签：Future、cancel、timeout、shutdown

**问**：`Future.cancel()` 返回 True 就意味着任务没执行吗？`future.result(timeout=1)` 超时后任务被取消了吗？怎么真正停掉正在运行的任务？

**答**：结论：`cancel()` 只在任务尚未开始（PENDING）时成功并返回 True；已开始运行（RUNNING）返回 False，任务会跑完，结果被保留但可能没人取。`result(timeout=1)` 超时只让调用方抛 `TimeoutError`，任务不会取消；`wait`/`as_completed` 的超时同理。
- **取舍**：线程无法强杀，停止已运行任务只能协作式：传 `stop` 事件、循环里查 `stop.is_set()`、阻塞调用设 `socket timeout`；`ProcessPoolExecutor` 可以通过杀进程强制结束（代价是状态丢失）。`shutdown(wait=False, cancel_futures=True)` 只取消排队中的任务。
- **实战**：超时后先 `cancel()`，返回 False 说明任务在跑，要记录告警并保证副作用幂等；排队的 future 取消后仍可调用 `cancelled()` 判断。

```python
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FTimeout

gate = threading.Event()


def slow():
    gate.wait(2.0)
    return "done"


ex = ThreadPoolExecutor(max_workers=1)
try:
    f1 = ex.submit(slow)
    f2 = ex.submit(lambda: 1)      # 排队, 尚未开始
    time.sleep(0.05)               # 让 f1 进入 RUNNING
    print("f2.cancel() ->", f2.cancel(), "| f1.cancel() ->", f1.cancel())
    assert f2.cancel() is True and f2.cancelled()
    assert f1.cancel() is False and f1.running()

    try:
        f1.result(timeout=0.05)
        raise AssertionError("应超时")
    except FTimeout as e:
        print("result 超时:", type(e).__name__, "| 任务仍在跑?", f1.running())
        assert f1.running()

    gate.set()
    assert f1.result(timeout=2) == "done"
    print("超时后任务仍会跑完; 要真停需协作式 stop 事件")
finally:
    gate.set()
    ex.shutdown(wait=True, cancel_futures=True)
```

**追问**：1) 为什么 `cancel()` 对已经 RUNNING 的 future 返回 False 而不是杀线程？（答：Python/C 层没有安全的线程强制终止 API，强杀会留下坏锁与半写数据） 2) `shutdown(wait=False)` 后进程能立刻退出吗？（答：工作线程默认 non-daemon，解释器通过 atexit `shutdown(wait=True)` 等任务，除非用 `os._exit`）

## 背诵要点

- `cancel()` 只对 PENDING 成功；RUNNING 返回 False；`result(timeout)` 超时不取消任务。
- 线程无法强杀：协作式 stop 事件/超时参数；取消排队用 `shutdown(cancel_futures=True)`。
- 超时后要记录并保证副作用幂等；`shutdown(wait=False)` 进程退出时仍会等线程。

## 复盘追问

- 请求超时返回 504 后，下游日志显示服务端还在写库，根因是什么？（提示：`result(timeout)` 没取消任务，请求线程返回了但工作线程继续跑，需要协作式取消或幂等）
- 为什么 `f2.cancel()` 成功但 `f1.cancel()` 失败，二者的状态有何不同？（提示：f2 还在队列 PENDING，f1 已被线程取走 RUNNING）

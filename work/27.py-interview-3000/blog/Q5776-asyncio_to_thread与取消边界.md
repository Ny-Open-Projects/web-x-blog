---
title: "[Q5776] asyncio.to_thread：contextvars 传播差异、默认线程池与取消边界"
date: 2026-11-25
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5776 · asyncio.to_thread：contextvars 传播差异、默认线程池与取消边界

> 难度：★★★★☆（P6） | 标签：asyncio、to_thread、run_in_executor、contextvars、取消

基线：CPython 3.12.2，纯标准库；实测 to_thread 的 contextvars 自动复制、run_in_executor 的不传播行为，以及「取消协程但线程照跑」的边界。

**问**：把同步 SDK(阻塞的数据库驱动)挪进协程服务，团队一直用 `loop.run_in_executor(None, fn)`，线上出了怪事：请求 ID 靠 `contextvars` 传递，主协程里明明 set 了，线程池 worker 里取出来是默认值，**日志串不起请求**。同事说换 `asyncio.to_thread` 就好了，也有人反对「两者不就是语法糖吗」。to_thread 和 run_in_executor 到底差在哪？worker 里真需要 context 时怎么办？协程侧 `cancel()` 之后，线程里正在跑的阻塞调用会被打断吗？

**答**：

- **结论**：三个实质差异：① **contextvars**：`asyncio.to_thread`（3.9+）自动**复制当前 context** 再派发，worker 里 `var.get()` 拿到的是派发时刻的快照；`run_in_executor` **不复制**：callable 在裸线程里跑，context 是线程自己的（新线程是空 context，池内复用线程更是上一任务的残留），要传播必须手动 `contextvars.copy_context().run(fn)` 包一层。② **参数形态**：to_thread 直接收 `*args, **kwargs`；run_in_executor 不收 kwargs，要 `functools.partial`。③ **线程池**：两者默认共用事件循环自带的 `ThreadPoolExecutor`（上限 `min(32, cpu+4)`）；`run_in_executor` 可传自建 executor 隔离，`to_thread` 没有 executor 参数，要换池只能 `loop.set_default_executor(...)`。**取消只影响等待，不影响线程**：协程侧立即得到 `CancelledError`，但线程里的阻塞调用会跑完才结束，线程杀不掉，能中断的只有「等待」。
- **取舍**：选型三问：要 contextvars 传播？是 → to_thread（或手动 copy_context 包 run_in_executor）；要精细控制池大小/线程命名？→ 自建 executor + run_in_executor（to_thread 不收 executor）；维护 3.8 以下兼容？→ run_in_executor。CPU 密集型任务别进线程池（GIL 下无效还占 worker），用 `ProcessPoolExecutor`（既有卡 Q5705 讲两代进程池差异）。注意 to_thread 的 context 是**快照复制**：协程里派发后再 `set` 新值不会同步到已派发的线程，传参就别绕全局，直接进函数参数。大并发的阻塞调用务必给独立池，避免与默认池里的其他任务互相挤兑。
- **实战**：请求 ID 失踪事故的修复：全库把 `run_in_executor(None, fn)` 换成 `asyncio.to_thread(fn)`，worker 里的日志立即带上请求 ID；确要保留 run_in_executor 的地方统一改为 `loop.run_in_executor(pool, ctx.run, fn)`（ctx 在提交时 `copy_context()`）。第二个事故：文件上传的阻塞压缩与普通 DB 查询同池，高峰互相饿死，拆成专属 `ThreadPoolExecutor(max_workers=8, thread_name_prefix="upload")`（命名诊断参见既有卡 Q5732）。第三件事是纠正取消预期：取消「上传」协程后线程仍会上传完整个文件，真正可中断的传输得把阻塞调用换成支持协作取消的分块写法，每块之间回到协程 `await` 一次（如 `await asyncio.sleep(0)`），让 `CancelledError` 在 await 点自然抛出；线程内部用共享的 `threading.Event` 当取消标志（线程里调 `asyncio.current_task()` 会报 no running event loop）。

下面实测：to_thread 的 context 传播、run_in_executor 的不传播与手动传播方案、kwargs 差异、取消边界。

```python
# to_thread: contextvars 自动复制; run_in_executor 不复制; 取消不杀线程
import asyncio
import contextvars
import functools
import threading
import time

req_var = contextvars.ContextVar("req", default="-")
thread_seen = []

def probe(tag):
    thread_seen.append((tag, req_var.get()))
    return req_var.get()

async def main():
    req_var.set("req-42")

    r1 = await asyncio.to_thread(probe, "to_thread")
    print("[1] to_thread 拿到 context:", r1)
    assert r1 == "req-42"

    loop = asyncio.get_running_loop()
    r2 = await loop.run_in_executor(None, probe, "executor")
    print("[2] run_in_executor 拿到:", r2, "(不传播, 是默认值/残留)")
    assert r2 == "-", "run_in_executor 不复制 contextvars"

    # 手动传播方案: copy_context().run 包一层
    ctx = contextvars.copy_context()
    r3 = await loop.run_in_executor(None, ctx.run, probe, "executor+ctx")
    print("[3] copy_context().run 传播:", r3)
    assert r3 == "req-42"

    # kwargs: to_thread 直接收, run_in_executor 要 functools.partial
    def cfg_task(name, level):
        return f"{name}@{level}"
    a = await asyncio.to_thread(cfg_task, name="job", level="high")
    b = await loop.run_in_executor(
        None, functools.partial(cfg_task, name="job", level="high"))
    print("[4] kwargs:", a, "|", b)
    assert a == b == "job@high"

    # 取消: 协程侧立即 CancelledError, 线程函数仍跑完
    finished = []

    def slow_block():
        time.sleep(0.2)
        finished.append("thread-done")
        return "ok"

    task = asyncio.ensure_future(asyncio.to_thread(slow_block))
    await asyncio.sleep(0.03)
    task.cancel()
    try:
        await task
        cancelled = False
    except asyncio.CancelledError:
        cancelled = True
    print("[5] 协程取消:", cancelled, "| 线程仍在跑:", finished)
    assert cancelled is True
    await asyncio.sleep(0.25)           # 等 worker 收尾, 验证线程确实跑完了
    assert finished == ["thread-done"]

    tags = {tag for tag, _ in thread_seen}
    print("[6] 各路径 worker 线程:", threading.current_thread() is threading.main_thread(), tags)
    assert "to_thread" in tags and "executor+ctx" in tags

asyncio.run(main())
print("[7] 结论: 要 context 用 to_thread 或 copy_context().run; 取消只断等待不杀线程")
```

**追问**：1) 为什么取消协程后线程里的阻塞调用还继续跑？真正可中断的方案是什么？线程一旦进入阻塞调用（C 扩展、系统调用），Python 无法从外部安全终止它；协程取消只是让「等待方」提前醒来抛 `CancelledError`。可中断的改造方向：① 把长阻塞拆成分块，块间用轮询/事件检查取消标志；② 用带超时的阻塞调用，超时后由协程侧决定放弃；③ 彻底方案是子进程（killable，参见既有卡 Q5706/Q5709 的进程生命周期账）。设计上要把「取消传播到哪一层」写清楚，默认只传播到 asyncio 层。

2) `run_in_executor` 为什么不自动复制 context？裸线程与池内复用线程的 context 分别是什么？它是 3.2 时代的老 API，语义就是「把 callable 丢给 executor」，没有上下文协议；自动复制是 to_thread 出现后才定义的行为（也保持了向后兼容，不悄悄改变老调用）。裸新线程的 context 是新建的空 context(`var.get()` 走 default)；线程池复用的线程则**残留上一个任务 set 过的值**：比空 context 更危险，因为请求 ID 会串号。所以「线程池 + contextvars」要么走 to_thread，要么显式 `copy_context().run`，禁止裸依赖池线程的残留状态。

## 背诵要点

- `to_thread`（3.9+）自动复制 contextvars 快照、kwargs 直传；`run_in_executor` 不复制 context(新线程为空、复用线程残留上一任务，会串号)，手动传播用 `contextvars.copy_context().run(fn)`。
- 两者默认共用循环自带线程池（min(32, cpu+4)）；量大的阻塞调用自建 executor 隔离并命名；CPU 密集走进程池。
- 取消只影响等待：协程侧立即 `CancelledError`，线程里的阻塞调用跑完才结束；可中断需分块协作或改子进程。

## 复盘追问

- 为什么日志里请求 ID 在 to_thread 的线程里能取到、在 run_in_executor 的线程里取不到？（to_thread 复制 context 快照；run_in_executor 不复制，池线程 context 是残留/空）
- 上传协程被取消后文件为什么仍上传完整？（取消只断协程等待，线程内阻塞调用不可中断；要可取消必须分块协作检查取消标志）

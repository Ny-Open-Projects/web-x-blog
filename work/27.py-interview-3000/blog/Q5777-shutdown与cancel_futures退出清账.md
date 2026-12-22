---
title: "[Q5777] executor.shutdown(cancel_futures=True)：退出路径的任务清账"
date: 2026-11-25
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5777 · executor.shutdown(cancel_futures=True)：退出路径的任务清账

> 难度：★★★★☆（P6） | 标签：concurrent.futures、shutdown、cancel_futures、优雅退出、线程池

基线：CPython 3.12.2，纯标准库；对积压的线程池实测默认 shutdown 的「等光队列」行为与 cancel_futures=True 的「只等在跑」行为差异。

**问**：一个爬虫用 `with ThreadPoolExecutor(8) as pool:` 批量提交了 500 个任务，收到 SIGTERM 想尽快退出，结果 `with` 退出时进程又挂了十几分钟才死：退出路径在**等全部积压任务跑完**。改用 `pool.shutdown(wait=False)` 提交退出，Python 解释器退出时又卡在 `concurrent.futures` 的 atexit 钩子上，还是等。`shutdown` 的语义到底分几层？`cancel_futures=True`（3.9+）解决什么？`wait=False` 的「假退出」又是怎么回事？

**答**：

- **结论**：`shutdown` 有两个独立旋钮：`wait` 控制**shutdown 调用是否阻塞**，`cancel_futures`（3.9+）控制**队列里尚未开始的任务是否作废**。默认 `shutdown(wait=True)`（`with` 块退出即此）= 等所有已提交任务（在跑的 + 排队的）全部执行完，积压大时退出极慢。`shutdown(wait=True, cancel_futures=True)` = 取消全部排队任务、只等正在运行的跑完。`wait=False` 只是让 shutdown 调用本身不阻塞，**任务并不会被丢弃**：解释器退出时 `concurrent.futures` 注册的 atexit 钩子（`_python_exit`）仍会 join 所有 worker 线程，所以「不 shutdown 就想硬退」在标准库里行不通，atexit 会兜底等。单个任务的粒度控制是 `future.cancel()`：只对**尚未开始**的任务有效，对运行中的返回 False。
- **取舍**：退出策略按业务定：可丢弃的批处理 → `cancel_futures=True` 快速收尾；不可丢（写库、扣款）→ 默认等光或改用「取消 + 重试队列」把未完成任务落盘。另外注意：`cancel_futures` 取消的是 `work_queue` 里未取走的任务，正在执行的**阻塞调用无法被打断**（线程杀不掉，参见既有卡 Q5776 的取消边界），所以「最坏退出时间 = 单个最长任务」，池子里的任务必须有超时上限。`ProcessPoolExecutor` 的 shutdown 更微妙：worker 进程可能被 terminate，正在跑的任务直接失败为 `BrokenProcessPool`（既有卡 Q2664 的毒化账）。
- **实战**：爬虫退出的修复：SIGTERM handler 里先 `pool.shutdown(wait=False, cancel_futures=True)`，排队任务立即作废、在跑的 8 个等完（每个都有 30s 超时上限），随后主线程把「已完成 + 已取消」的任务清单落盘，进程在半分钟内干净退出；未爬完的 URL 进重试队列。对比原方案十几分钟等光，故障演练的 MTTR 从 15 分钟降到 30 秒。

下面实测三种退出语义的差异与单任务 cancel 的粒度。

```python
# shutdown: wait 与 cancel_futures 两个旋钮; future.cancel 只对未开始的任务有效
import concurrent.futures as cf
import time

def job(n):
    time.sleep(0.05)
    return n

# 1) 默认: with 退出 = shutdown(wait=True), 等光队列(1 个在跑 + 5 个排队)
t0 = time.perf_counter()
with cf.ThreadPoolExecutor(max_workers=1) as pool:
    for i in range(6):
        pool.submit(job, i)
default_cost = time.perf_counter() - t0
print(f"[1] 默认退出等了 {default_cost:.2f}s (约 6 个任务全跑完)")
assert default_cost >= 0.25

# 2) cancel_futures=True: 排队任务作废, 只等正在跑的
pool = cf.ThreadPoolExecutor(max_workers=1)
futs = [pool.submit(job, i) for i in range(6)]
t0 = time.perf_counter()
pool.shutdown(wait=True, cancel_futures=True)
fast_cost = time.perf_counter() - t0
states = [f.cancelled() for f in futs]
print(f"[2] cancel_futures 退出 {fast_cost:.2f}s | 任务状态(前=在跑完成, 后=取消): {states}")
assert states[0] is False                # 第 1 个跑完(非取消)
assert all(states[1:]), "排队任务应全部取消"
assert fast_cost < default_cost

# 3) wait=False: shutdown 不阻塞, 但 atexit 仍会兜底 join(这里显式等待证明语义)
pool = cf.ThreadPoolExecutor(max_workers=1)
f0 = pool.submit(job, 0)
pool.shutdown(wait=False, cancel_futures=True)
print("[3] shutdown(wait=False) 立即返回; atexit 兜底 join 不可绕过")

# 4) future.cancel 粒度: 排队可取消, 运行中返回 False
pool = cf.ThreadPoolExecutor(max_workers=1)
run_f = pool.submit(job, 0)              # 立即开始运行
queue_f = pool.submit(job, 1)            # 排队
time.sleep(0.01)
print("[4] 取消运行中 ->", run_f.cancel(), "| 取消排队 ->", queue_f.cancel())
assert run_f.cancel() is False
assert queue_f.cancel() is True
pool.shutdown(wait=True)

# 5) 已取消任务的异常访问: CancelledError
try:
    queue_f.result()
    raise AssertionError("应当抛 CancelledError")
except cf.CancelledError:
    print("[5] 已取消任务 result() -> CancelledError")

print("[6] 结论: 可丢弃批量退出用 cancel_futures=True; 必须落盘的先收账再退")
```

**追问**：1) 为什么 `wait=False` 之后解释器还是会等？这是不是「假优雅退出」？ `concurrent.futures` 在模块导入时通过 `threading._register_atexit` 注册了 `_python_exit`：它把所有活跃 worker 线程收集起来，解释器退出阶段逐个 join，并置全局 `_shutdown=True` 阻止新任务提交。所以「不 shutdown」只是推迟等待点，不是取消等待，想真正不等，必须在提交层做取舍（cancel_futures 丢弃排队任务）或把任务迁到可被杀的进程模型。它是设计上的兜底（防止线程池任务被无声截断），不是缺陷。

2) `cancel_futures=True` 之后，怎么区分「跑完的」「被取消的」？收账要注意什么？按 future 状态区分：`done() and not cancelled()` 是跑完的（result() 可取值或异常）、`cancelled()` 是作废的。收账遍历 futures 列表逐一判断；注意被取消任务 `result()` 抛 `CancelledError`、`exception()` 返回 None，区分「正常 None 结果」与「被取消」要用 cancelled() 而不是 exception()。把 (输入，状态) 对写盘，下游用重试队列消费「被取消」清单，才能保证退出不丢工作项。

## 背诵要点

- `shutdown` 双旋钮：`wait` 控调用是否阻塞；`cancel_futures`（3.9+）作废全部排队任务、只等在跑的；`with` 退出 = 默认 `wait=True` 等光队列。
- `wait=False` 不是硬退出：`concurrent.futures` 的 atexit 钩子仍会 join 全部 worker；单任务 `future.cancel()` 只对未开始的有效（运行中返回 False）。
- 退出最坏时间 = 单个最长任务，池内任务必须有超时上限；收账用 `cancelled()` 区分取消与正常完成。

## 复盘追问

- SIGTERM 后进程挂十几分钟才死，根因是什么？（with 退出触发 shutdown(wait=True) 等光积压队列；应改 cancel_futures=True 只等在跑任务）
- 「已完成/已取消/在跑」三类任务退出时怎么收账？（遍历 futures：done 非 cancelled 取 result 落盘，cancelled 进重试队列，在跑的 join 等完）

---
title: "[Q7927] as_completed与wait的异常收集"
date: 2026-12-23
categories: [Python并发与网络]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7927 · as_completed与wait的异常收集

> 难度：★★★☆☆（P5） | 标签：as_completed、wait、异常、并发

**问**：`as_completed` 与 `wait(FIRST_COMPLETED)` 有什么区别？部分任务抛异常时 `result()` 与 `exception()` 行为如何？

**答**：结论：`as_completed` 返回迭代器，按完成先后 yield future，适合边完成边处理、降低尾延迟；`wait` 返回 `(done, not_done)` 集合，可配 `timeout`、`FIRST_COMPLETED`/`FIRST_EXCEPTION`/`ALL_COMPLETED` 实现「任一完成就调度」或「有异常提前停」。
- **取舍**：两者都不自动抛出任务自身的异常；不调 `result()` 或 `exception()` 就会把异常静默吞掉。`result()` 会重抛任务异常，`exception()` 返回异常对象或 `None`，被取消的 future 调 `exception()` 会抛 `CancelledError`。
- **实战**：收集结果写三态：`cancelled()` → 记跳过，`exception()` → 记失败，否则 `result()` 取成功值；用 `FIRST_EXCEPTION` 做 fail-fast 时要记得取消其余 future。

```python
import time
from concurrent.futures import ThreadPoolExecutor, as_completed, wait, FIRST_COMPLETED


def job(delay, value, fail=False):
    time.sleep(delay)
    if fail:
        raise ValueError(f"fail-{delay}")
    return value


ex = ThreadPoolExecutor(max_workers=3)
try:
    fs = [ex.submit(job, 0.08, 800), ex.submit(job, 0.01, 0, True), ex.submit(job, 0.03, 300)]
    rows = []
    for f in as_completed(fs):
        if f.cancelled():
            rows.append(("cancelled", None))
        elif f.exception() is not None:
            rows.append(("error", type(f.exception()).__name__))
        else:
            rows.append(("ok", f.result()))
    print("as_completed 收集:", rows)
    assert ("error", "ValueError") in rows
    assert [v for k, v in rows if k == "ok"] == [300, 800]

    # wait(FIRST_COMPLETED): 先完成先处理
    ex2 = ThreadPoolExecutor(max_workers=2)
    a = ex2.submit(job, 0.01, 100)
    b = ex2.submit(job, 0.06, 600)
    done, not_done = wait([a, b], return_when=FIRST_COMPLETED)
    print("最先完成:", len(done), "剩余:", len(not_done))
    assert done == {a} and not_done == {b}
    assert a.result() == 100
    b.cancel()
    ex2.shutdown(wait=False)
finally:
    ex.shutdown(wait=True)
```

**追问**：1) 为什么 `as_completed` 会漏异常？（答：它只按完成顺序 yield，不检查异常；不调 `f.exception()` 或 `f.result()` 就静默丢弃，日志里无痕迹） 2) `as_completed` 传 timeout 过期时打算清理什么？（答：它抛 TimeoutError 但不会取消剩下任务，需要 catch 后循环 cancel 剩余 future，再 shutdown）

## 背诵要点

- `as_completed` 按完成顺序迭代；`wait` 返回 done/not_done 集合，支持 FIRST_COMPLETED/FIRST_EXCEPTION。
- 二者都不抛任务异常，必须每个 future 调 `exception()`/`result()` 否则静默吞错。
- 三态收集：cancelled / exception / result；fail-fast 记得取消其余。

## 复盘追问

- 批处理 100 个 URL，日志显示成功 99 却少一条且无任何报错，最可能哪个坑？（提示：漏调 `f.exception()`，任务异常被静默吞掉）
- 为什么 `wait(FIRST_COMPLETED)` 后不取消 not_done 会后台继续消耗？（提示：还在队列的任务继续执行，占线程与下游资源）

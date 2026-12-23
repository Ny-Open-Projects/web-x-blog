---
title: "[Q7904] 异步函数装饰器与markcoroutinefunction"
date: 2026-12-23
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7904 · 异步函数装饰器与markcoroutinefunction

> 难度：★★★☆☆（P5） | 标签：装饰器、async、inspect、coroutine

**问**：用同步装饰器包 `async def` 会出什么问题？为什么 `iscoroutinefunction` 会变 False，`inspect.markcoroutinefunction` 在 3.12 里补了什么洞？

**答**：结论：同步 wrapper 调用后返回的是协程对象，但 wrapper 自身被 `inspect.iscoroutinefunction` 判为普通函数；依赖该判定的框架（依赖注入、任务调度、pytest 插件）会把它当同步函数处理，于是协程从未被 await，轻则 `coroutine was never awaited` 警告，重则任务根本没跑。
- **取舍**：最稳的写法是 `async def wrapper` 里 `await fn(...)`，代价是多一层协程帧；确实需要同步 wrapper（比如在调用前做同步计数）时，3.12 提供 `inspect.markcoroutinefunction(wrapper)` 打标记，让 `inspect.iscoroutinefunction` 返回 True；低版本可用 `asyncio.iscoroutinefunction` 或检测返回值再包一层。
- **实战**：异步重试、日志、鉴权装饰器一律 `async def`；轮询与等待用 `asyncio.sleep` 而不是 `time.sleep`，后者会堵死整个事件循环。

```python
import asyncio
import functools
import inspect


async def fetch(x):
    await asyncio.sleep(0)
    return x * 2


def sync_deco(fn):
    @functools.wraps(fn)
    def wrapper(*a, **kw):
        return fn(*a, **kw)
    return wrapper


def async_deco(fn):
    @functools.wraps(fn)
    async def wrapper(*a, **kw):
        return await fn(*a, **kw)
    return wrapper


bad = sync_deco(fetch)
good = async_deco(fetch)
print("sync wrapper iscoroutinefunction:", inspect.iscoroutinefunction(bad))
print("async wrapper iscoroutinefunction:", inspect.iscoroutinefunction(good))
assert not inspect.iscoroutinefunction(bad)
assert inspect.iscoroutinefunction(good)

if hasattr(inspect, "markcoroutinefunction"):
    inspect.markcoroutinefunction(bad)
    assert inspect.iscoroutinefunction(bad)
    print("3.12 markcoroutinefunction 后 bad 也被识别为协程函数")

print("async_deco 结果:", asyncio.run(good(21)))
assert asyncio.run(good(21)) == 42
```

**追问**：1) 异步装饰器里用 `time.sleep(1)` 而不是 `await asyncio.sleep(1)` 会怎样？(答：整个事件循环被阻塞 1 秒，所有并发协程全部停摆；并发服务里是事故) 2) `functools.wraps` 能保住 `__wrapped__`，为什么 `inspect.iscoroutinefunction` 不会自动跟随 `__wrapped__` 看原函数？(答：`iscoroutinefunction` 只检查对象自身的 `CO_COROUTINE` 标志或标记函数，不跟随 `__wrapped__`；所以同步 wrapper 需要显式标记)

## 背诵要点

- 同步 wrapper 包 `async def`：调用返回协程对象，但 wrapper 本身不被认作协程函数，协程可能永不 await。
- 首选 `async def` wrapper；不得已同步 wrapper 用 3.12 的 `inspect.markcoroutinefunction` 打标记。
- 异步装饰器内部只许 `await asyncio.sleep`，禁止阻塞调用。

## 复盘追问

- 为什么给 `async def` 加同步计时装饰器后，接口偶发返回「协程对象」而不是 JSON？（提示：框架判定 wrapper 是同步函数，直接返回了未 await 的协程对象）
- 3.12 之前怎么让同步 wrapper 被框架识别为协程函数？（提示：用 `asyncio.iscoroutinefunction` 兼容层或让 wrapper 返回 awaitable 并引导框架 await）

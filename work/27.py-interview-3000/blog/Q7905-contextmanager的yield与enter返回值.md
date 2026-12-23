---
title: "[Q7905] contextmanager的yield与enter返回值"
date: 2026-12-23
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7905 · contextmanager的yield与enter返回值

> 难度：★★★☆☆（P5） | 标签：上下文管理器、contextlib、with、异常

**问**：`with` 里 `as` 拿到的是 `__enter__` 的返回值，为什么常见实现都 `return self`？`@contextmanager` 的 `yield` 前后异常是怎么流动的？

**答**：结论：`with ... as x` 只绑定 `__enter__` 的返回值，与 `__exit__` 无关；返回 self 是为了让 `as` 之后能直接调对象方法（文件、锁、连接、事务都在用），返回更具体的资源对象也合法。`@contextmanager` 把生成器切成两半：`yield` 之前等价 `__enter__`，`yield` 的值就是 `as` 绑定值；`with` 体内抛异常时，`contextlib` 会在 `yield` 处 `throw` 回来，生成器可用 `try/except/finally` 处理，没接住就继续向外传播。
- **取舍**：`yield` 之后必须有 `finally` 放释放逻辑，否则体内异常会让清理丢；在 `yield` 处吞掉异常不重新抛，等价于 `__exit__` 返回 True，会隐藏错误，只在明确要「吸收特定异常」时才这么写。
- **实战**：`@contextmanager` 的生成器只能 yield 一次，多次 yield 会直接 `RuntimeError`；需要跨阶段多次让出控制权要用协程或独立对象。

```python
from contextlib import contextmanager
import time


@contextmanager
def timer(name):
    t0 = time.perf_counter()
    try:
        yield name          # as 绑定的值
    finally:                # 正常/异常都会执行
        print(f"[{name}] 耗时 {time.perf_counter() - t0:.4f}s")


with timer("正常") as label:
    assert label == "正常"
    time.sleep(0.01)


@contextmanager
def swallow():
    try:
        yield "ok"
    except ValueError:
        print("已捕获并吞掉 ValueError")


with swallow() as v:
    assert v == "ok"
    raise ValueError("boom")
print("吞掉异常后继续执行")
assert True
```

**追问**：1) `@contextmanager` 的生成器里 `yield` 之后直接 `return` 不写 `finally`，with 体内抛异常时清理代码还执行吗？(答：会执行，异常在 yield 处被 throw 进生成器，生成器若没捕获会带着异常离开，`return` 之后的代码确实跑不到；所以清理必须放 `finally`) 2) 为什么同一个上下文管理器不能复用放进两个 `with`？(答：生成器只 yield 一次，第二次 `__enter__` 会拿不到 `yield` 值或直接报错；类实现只要无状态可重用，但有状态对象（如锁）本就不能并发重用)

## 背诵要点

- `as` 拿到的是 `__enter__` 返回值；返回 self 便于链式与方法调用。
- `@contextmanager` 的 `yield` 前是 enter、后是 exit，异常在 `yield` 处 throw 进生成器。
- 清理逻辑必须放 `finally`；yield 处吞异常等价 `__exit__` 返回 True。

## 复盘追问

- 用 `@contextmanager` 写加锁时只把 `lock.release()` 写在 `yield` 后面会出什么问题？（提示：体内异常时控制权在 yield 处抛出，yield 后普通代码不会执行，锁泄漏；必须 try/finally）
- 为什么 `@contextmanager` 生成器 yield 两次会报什么错？（提示：`RuntimeError: generator didn't stop` 之类的 contextmanager 协议错误）

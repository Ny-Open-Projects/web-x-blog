---
title: "[Q7906] ExitStack动态资源与回调顺序"
date: 2026-12-23
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7906 · ExitStack动态资源与回调顺序

> 难度：★★★☆☆（P5） | 标签：ExitStack、contextlib、资源管理、LIFO

**问**：循环里按需打开多个资源时没法写固定个数的 `with`，怎么保证异常路径也全部关闭？`ExitStack.callback` 与 `enter_context` 的退出顺序有什么讲究？

**答**：结论：`contextlib.ExitStack` 把「进入」与「退出」解耦：`enter_context(cm)` 立即进入并把 `__exit__` 压栈，`callback(fn, *args)` 注册清理函数，退出时按**后进先出**执行，和嵌套 `with` 的顺序一致。
- **取舍**：LIFO 意味着先注册的资源后关，所以「外层的先 enter」才符合直觉（栈底先不退、栈顶先退）。`pop_all()` 把已注册的清理责任转交给新的 stack，用于必须把生命周期延后的 API；`AsyncExitStack` 对应 `__aenter__`/`__aexit__`。任一 `__exit__` 返回 True 会吞掉异常，但后续回调仍会执行。
- **实战**：批量打开文件、动态加锁、临时目录与 mock patch 都用 ExitStack，避免「第 N 个失败，前面 N-1 个泄漏」；同样，`unittest.mock` 的 `patch` 在循环里用 ExitStack 管理最稳。

```python
from contextlib import ExitStack, contextmanager

log = []


@contextmanager
def resource(name):
    log.append(("enter", name))
    try:
        yield name.upper()
    finally:
        log.append(("exit", name))


with ExitStack() as stack:
    vals = [stack.enter_context(resource(f"r{i}")) for i in range(3)]
    stack.callback(lambda: log.append(("callback", "last")))
    print("进入后:", log, vals)

print("退出后:", log)
assert vals == ["R0", "R1", "R2"]
assert log == [("enter", "r0"), ("enter", "r1"), ("enter", "r2"),
               ("callback", "last"),
               ("exit", "r2"), ("exit", "r1"), ("exit", "r0")]

# 异常路径: 已进入的资源仍按 LIFO 关闭
log.clear()
try:
    with ExitStack() as stack:
        stack.enter_context(resource("a"))
        stack.enter_context(resource("b"))
        raise RuntimeError("中途失败")
except RuntimeError as e:
    print("异常:", e)
assert log == [("enter", "a"), ("enter", "b"), ("exit", "b"), ("exit", "a")]
```

**追问**：1) `ExitStack` 里的某个 `__exit__` 抛异常，后面的回调还会执行吗？(答：会，ExitStack 用类似 `try/finally` 的链继续执行剩余回调，最终把异常抛出；但多个异常会合并成 ExceptionGroup 上下文或保留最后抛出的，排查时看 `__context__`) 2) `pop_all` 的典型场景？(答：把清理责任从当前 stack 转交给新 stack，比如把一批资源的关闭延迟到 `with` 块外部，常用于装饰器/工厂函数把资源打包返回)

## 背诵要点

- `ExitStack`：`enter_context` 进入并压栈，`callback` 注册清理，退出按 LIFO 执行。
- 异常路径同样走完全部清理；`pop_all` 转交清理责任，`AsyncExitStack` 用于异步资源。
- 动态数量资源（批量文件/锁/patch）用 ExitStack 防泄漏。

## 复盘追问

- 为什么循环里 `stack.callback(close, f)` 比手动写 try/finally 更稳？（提示：任意一步失败，前面已 enter 的都会由 stack 统一关闭）
- `ExitStack` 退出时某个清理函数抛错，后面注册的清理还会跑吗？为什么？（提示：会，stack 继续执行其余回调，再把异常向上抛）

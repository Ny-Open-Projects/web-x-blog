---
title: "[Q7907] exit吞异常与suppress边界"
date: 2026-12-23
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7907 · exit吞异常与suppress边界

> 难度：★★★☆☆（P5） | 标签：上下文管理器、__exit__、suppress、异常

**问**：`__exit__` 返回 True 真的能吞掉异常吗？如果 `__exit__` 自己抛了新异常会怎样？`contextlib.suppress` 怎么用才不掩盖 bug？

**答**：结论：`__exit__(exc_type, exc, tb)` 返回真值表示异常已处理、不再传播；返回 `None`/False 则继续传播。若 `__exit__` 自己抛异常，新异常会替换原异常，原异常挂在 `__context__` 上，所以清理逻辑里二次出错会把根因盖掉，排查时要顺着 `__context__` 往下看。
- **取舍**：`suppress(SomeError)` 只适合明确可忽略的窄异常（关闭已关闭的文件、删除不存在的临时文件），不能拿裸 `except: pass` 包大段逻辑；吞异常前至少记日志或计数，否则线上问题会静默消失。
- **实战**：写 `__exit__` 时清理自身也要包 `try/except`，保证不改变原异常语义；测试里分别断言「吞掉」「传播」「清理抛新异常并保留 `__context__`」三条路径。

```python
from contextlib import suppress


class Guard:
    def __init__(self, swallow=False, blow_up=False):
        self.swallow = swallow
        self.blow_up = blow_up

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        if self.blow_up and exc is not None:
            raise RuntimeError("清理失败") from None
        return self.swallow


caught = None
try:
    with Guard(swallow=True):
        raise KeyError("x")
except KeyError as e:
    caught = e
print("swallow=True 仍传播?", caught is not None)
assert caught is None

try:
    with Guard(swallow=False):
        raise KeyError("y")
except KeyError as e:
    print("swallow=False 传播:", repr(e))

try:
    with Guard(blow_up=True):
        raise KeyError("z")
except RuntimeError as e:
    print("清理抛新异常:", e, "| __context__:", type(e.__context__).__name__)
    assert isinstance(e.__context__, KeyError)

with suppress(FileNotFoundError):
    open("/nonexistent/path/for/demo")
print("suppress 只吞指定异常")
```

**追问**：1) `__exit__` 返回 True 时，`with` 后面的代码继续执行吗？(答：继续，异常被吞掉后控制流从 with 之后接着走，所以后续可能拿到未初始化的状态) 2) 为什么 `raise RuntimeError(...) from None` 后 `__context__` 还在？(答：`from None` 只把 `__suppress_context__` 置 True 隐藏展示，`__context__` 仍保存原异常，供调试与日志追溯)

## 背诵要点

- `__exit__` 返回真值吞异常，返回 None/False 继续传播；自身抛错会替换原异常并保留 `__context__`。
- `suppress` 只包窄异常；宽泛吞异常会掩盖真实 bug，吞前至少记日志。
- `from None` 隐藏展示但不删除 `__context__`，根因仍可追。

## 复盘追问

- `__exit__` 里忘记 `return False` 但写了个 `return 1`，会有什么后果？（提示：真值吞掉异常，with 体内任何异常静默消失）
- 清理代码抛新异常后，日志里为什么看不到最初的报错？怎么办？（提示：新异常替换了原异常，原异常在 `__context__` 里，需打印 `__context__` 或用 `from` 链）

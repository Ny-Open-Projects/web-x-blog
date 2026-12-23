---
title: "[Q7901] 装饰器保签名wraps与wrapped链"
date: 2026-12-23
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7901 · 装饰器保签名wraps与wrapped链

> 难度：★★★☆☆（P5） | 标签：装饰器、functools.wraps、inspect、__wrapped__

**问**：写完装饰器后 `help()` 显示的是 `wrapper`、日志里函数名也重复，为什么？`functools.wraps` 复制了哪些属性，`__wrapped__` 又有什么用？

**答**：结论：装饰器返回的新函数默认只剩 `wrapper` 这个名字，原函数的 `__name__`、`__qualname__`、`__doc__`、`__module__`、`__annotations__`、`__dict__` 全丢了。`functools.wraps(fn)` 按 `WRAPPER_ASSIGNMENTS` 复制这些元信息，按 `WRAPPER_UPDATES` 用 `fn.__dict__` 更新 `wrapper.__dict__`，并设置 `wrapper.__wrapped__ = fn`。
- **取舍**：不保签名会出三类事故：路由注册按函数名冲突（FastAPI/Flask）、pytest 收集到两个同名用例、`inspect.signature` 显示的参数不可信。`__wrapped__` 让 `inspect.signature`（默认 `follow_wrapped=True`）与 `inspect.unwrap` 能看回原函数，文档工具与调试器也依赖它。
- **实战**：排查装饰器链时用 `inspect.unwrap(fn)` 拿到最内层，或用 `while hasattr(f, "__wrapped__")` 数层数；需要保留原签名又改行为，优先 `wraps` 加参数透传，而不是手写一堆属性赋值。

```python
import functools
import inspect


def bad_deco(fn):
    def wrapper(*args, **kwargs):
        return fn(*args, **kwargs)
    return wrapper


def good_deco(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        return fn(*args, **kwargs)
    return wrapper


def add(a: int, b: int = 2) -> int:
    """两数相加。"""
    return a + b


bad = bad_deco(add)
good = good_deco(add)
print("bad :", bad.__name__, inspect.signature(bad))
print("good:", good.__name__, inspect.signature(good))
assert bad.__name__ == "wrapper" and good.__name__ == "add"
assert good.__doc__ == "两数相加。" and good.__annotations__["a"] is int
assert good.__wrapped__ is add and inspect.unwrap(good) is add

# 链式装饰器: unwrap 能一路回到原函数
chained = good_deco(good_deco(add))
assert inspect.unwrap(chained) is add
# 链中某一层没写 wraps(无 __wrapped__), unwrap 会停在那一层
broken = good_deco(bad_deco(add))
assert inspect.unwrap(broken) is not add
print("wraps 保留元信息与 __wrapped__ 链; signature 自动穿透到 add:", inspect.signature(chained))
```

**追问**：1) `functools.wraps` 的 `assigned` 与 `updated` 参数什么时候要改？(答：包装类实例、要额外合并属性表，或包装可调用对象没有 `__name__` 时；改 `assigned` 可避免把不存在的属性拷贝失败) 2) 为什么 `inspect.signature` 对 C 函数或 `functools.partial` 有时拿不到签名？(答：C 实现未提供 `__text_signature__`，或未设置 `__signature__`；partial 由 `inspect` 专门处理，拿不到时会抛 `ValueError`，装饰器里可显式设 `__signature__` 兜底)

## 背诵要点

- 装饰器不 `wraps` 会丢 `__name__`/`__doc__`/`__annotations__`/`__dict__`，路由、pytest、签名反射全部受影响。
- `functools.wraps` 复制元信息并设置 `__wrapped__`；`inspect.signature` 默认沿 `__wrapped__` 穿透。
- `inspect.unwrap` 解整条装饰链，排查嵌套装饰器时先解包再看真实签名。

## 复盘追问

- 同一模块里两个被装饰函数都叫 `wrapper`，FastAPI 启动时报重复 operation id，根因是什么？（提示：装饰器没 `wraps`，`__name__` 都为 `wrapper`，路由名冲突）
- 为什么 `good.__dict__` 会带上原函数的自定义属性但 `bad.__dict__` 不带？（提示：`WRAPPER_UPDATES` 会把原函数 `__dict__` 合并进 wrapper）

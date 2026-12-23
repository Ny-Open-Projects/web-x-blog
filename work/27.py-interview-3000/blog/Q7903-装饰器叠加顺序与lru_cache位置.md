---
title: "[Q7903] 装饰器叠加顺序与lru_cache位置"
date: 2026-12-23
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7903 · 装饰器叠加顺序与lru_cache位置

> 难度：★★★☆☆（P5） | 标签：装饰器顺序、lru_cache、functools、缓存

**问**：多个装饰器叠加时谁先执行？`@lru_cache` 放在校验装饰器的内层还是外层，结果有什么不同？

**答**：结论：语法糖按「自下而上包裹、调用时自外向内」执行：`@A @B def f` 等价 `f = A(B(f))`，调用 f 时先经过 A 再到 B；函数体最后执行，返回时反向再穿一趟。
- **取舍**：`lru_cache` 的缓存键是进入缓存层时的实参原样，不做规范化。校验、类型转换装饰器放外层，非法参数先被拦下，不会进缓存；若缓存在最外层，非法参数既占缓存键又占容量，还可能把「校验通过但瞬时失败」的结果直接缓存。`lru_cache` 不缓存异常，但会把返回的 `None` 正常缓存。
- **实战**：顺序原则是「缓存最内层（紧贴纯函数）、校验/重试/鉴权在外层」；用 `cache_info()` 验证命中率，参数不可哈希（list/dict）会直接 `TypeError`，需要先转成 tuple 或 frozenset。

```python
import functools

order = []


def trace(name):
    def deco(fn):
        @functools.wraps(fn)
        def wrapper(*a, **kw):
            order.append(name)
            return fn(*a, **kw)
        return wrapper
    return deco


@trace("outer")
@trace("inner")
def hello(x):
    return x


order.clear()
hello(1)
print("调用顺序:", order)
assert order == ["outer", "inner"]


@trace("validate")
@functools.lru_cache(maxsize=8)
def parse(x):
    if not isinstance(x, int):
        raise TypeError("只接受 int")
    return x * x


parse(3)
parse(3)
parse(4)
info = parse.__wrapped__.cache_info()
print("cache:", info)
assert info.hits == 1 and info.misses == 2
try:
    parse([1])
except TypeError as e:
    print("非法参数被外层校验拦下，未进缓存:", e)
assert parse.__wrapped__.cache_info().currsize == 2
print("最终缓存统计:", parse.__wrapped__.cache_info())
```

**追问**：1) `lru_cache` 装饰方法时为什么会导致实例永远不释放？(答：缓存键含 `self`，实例被缓存强引用；做法是改用实例级缓存字典，或提供 `cache_clear` 在销毁时清理，或用 `functools.cached_property` 把缓存挂实例上) 2) 想缓存「失败结果」防缓存穿透，`lru_cache` 够吗？(答：不够，它不缓存异常；需要包一层返回 `(ok, value)` 结构，或自己写 cache dict 记哨兵值)

## 背诵要点

- 叠加顺序：自下而上包裹，调用自外向内；`@A @B` 等价 `A(B(f))`。
- 缓存键是进入缓存层时的实参原样；校验/转换在外层、缓存贴纯函数。
- `lru_cache` 不缓存异常但缓存 `None`；不可哈希参数直接 `TypeError`。

## 复盘追问

- 为什么「缓存包住校验」会让非法参数也能命中缓存或抛错位置变了？（提示：非法参数进入缓存键，命中时根本不会再走校验）
- 为什么 `lru_cache` 包方法可能内存泄漏，怎么破？（提示：键持有 `self` 强引用；实例级缓存或退役时 `cache_clear`）

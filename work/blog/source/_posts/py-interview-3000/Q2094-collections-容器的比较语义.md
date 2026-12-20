---
title: "[Q2094] collections 容器的比较语义"
date: 2026-11-17
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q2094 · collections 容器的比较语义

> 难度：★★★☆☆ | 标签：collections，比较语义，版本差异

**问**：namedtuple、deque、Counter 的 == 各自按什么规则比？有什么版本坑？

**答**：三个容器三套规则。namedtuple 继承 tuple 的相等性：按位置逐元素比，**字段名与类型不参与**：Point(1, 2) == Vec(1, 2) == (1, 2) 全为 True，这是「结构相等」的取舍，要类型敏感得自己写 `__eq__` 先比 type（或者直接用 dataclass，它默认生成的 `__eq__` 第一行就是同类检查）。deque 按序列内容比较，但类型门禁存在：deque([1,2,3]) == [1,2,3] 是 False。Counter 在 3.9 沿用 dict 语义，零计数条目参与比较，Counter(a=2, b=0) != Counter(a=2)，与普通 dict 比也不等；3.10 起才把缺失视为零计数并补齐 <、<= 等多重集合比较，demo 用版本守卫展示了两种行为。跨版本库代码里对 Counter 做相等判断前，先想清楚要的是 dict 语义还是多重集语义。

```python
# file: code/01_语言核心与底层/q2094_collections_compare.py
"""collections 容器的比较语义:namedtuple、deque 与 Counter。"""
import collections
import sys
from dataclasses import dataclass
from typing import NamedTuple

Point = collections.namedtuple("Point", ["x", "y"])
Vec = collections.namedtuple("Vec", ["x", "y"])


class NT(NamedTuple):
    x: int
    y: int


@dataclass
class DP:
    x: int
    y: int


@dataclass
class DQ:
    x: int
    y: int


if __name__ == "__main__":
    print("namedtuple 按元组比较,字段名不参与:", Point(1, 2) == Vec(1, 2) == (1, 2))
    print("typing.NamedTuple 同样继承 tuple:", NT(1, 2) == Point(1, 2))
    print("位置参与比较:", Point(1, 2) == Point(2, 1))

    d1 = collections.deque([1, 2, 3])
    d2 = collections.deque([1, 2, 3])
    print("deque 与 deque:", d1 == d2, "| deque 与 list:", d1 == [1, 2, 3])

    # dataclass 默认生成的 __eq__ 先查同类, 所以是类型敏感的
    print("dataclass 与 tuple:", DP(1, 2) == (1, 2), "| 字段相同的两个 dataclass:", DP(1, 2) == DQ(1, 2))

    c1 = collections.Counter(a=2, b=0)
    c2 = collections.Counter(a=2)
    if sys.version_info >= (3, 10):
        print("3.10+ 缺失视为零计数:", c1 == c2,
              "| 多重集合比较:", collections.Counter(a=1) <= collections.Counter(a=1, b=2))
    else:
        try:
            c1 < c2
        except TypeError:
            print("3.9 没有 Counter 的 < 比较:TypeError,3.10 才补齐")
    # 3.9 的 Counter 沿用 dict 语义: 零计数条目参与比较, 等价于按底层 dict 比
    print("按 dict 语义比(3.9 行为):", dict(c1) == dict(c2), "| Counter 与 dict:", c1 == {"a": 2})
```

**追问**：1) 为什么 namedtuple 不按类型比较？它直接继承 tuple 相等性，类型只是工厂产物；想要类型敏感怎么办？自定义 `__eq__` 先比对 type 再比字段，或者换成 dataclass——它默认的 `__eq__` 就带同类检查（不同类直接返回 NotImplemented）。2) 各容器的比较语义？dict 按键值对（顺序无关）；Counter 3.10+ 按多重集（缺失视为零计数）；list/tuple 按位置；frozenset 按集合；Counter(a=1,b=2)==Counter(b=2,a=1) 为 True。3) 类型不敏感的放大效应？Point(1,2) == (1,2) 为 True 让「类型收窄」失效；跨类型相等混入 set/dict 造成隐性覆盖（Q539 的 True/1 同源问题）。4) 生产陷阱？把 namedtuple 当成类型敏感（Point(1,2) == Vec(1,2) 为 True，跨类实例混进 dict/set 会互相覆盖）；Counter 与 dict 互比；比较语义没写进文档。

```mermaid
flowchart TD
    I[collections 比较] --> J[namedtuple 按元组 不查类型]
    I --> K[deque 按序列 有类型门禁]
    I --> L[Counter 3.9 dict 语义 / 3.10 多重集]
    I --> M[dataclass 默认查同类]
```

## 背诵要点
- namedtuple 相等性按位置逐元素比、字段名与类型不参与，Point(1, 2) == Vec(1, 2) == (1, 2) 全 True（要类型敏感自己写 `__eq__`，或用 dataclass：默认 `__eq__` 已做同类检查）；deque 按序列内容比但有类型门禁。
- Counter 在 3.9 沿用 dict 语义，零计数条目参与比较，Counter(a=2, b=0) != Counter(a=2)，与普通 dict 比也不等；3.10 起才把缺失视为零计数并补齐 <、<= 等多重集合比较（3.9 没有 Counter 的 < 比较，TypeError）。
- 跨版本库代码里对 Counter 做相等判断前，先想清楚要的是 dict 语义还是多重集语义；类型不敏感的放大效应，Point(1,2) == (1,2) 让「类型收窄」失效，跨类型相等混入 set/dict 造成隐性覆盖（Q539 的 True/1 同源）。

## 复盘追问
- namedtuple 与 dataclass 的 == 谁类型敏感？（namedtuple/NamedTuple 继承 tuple 比较，不查类型；dataclass 默认 `__eq__` 先查 `other.__class__ is self.__class__`，不同类直接不等，`DP(1, 2) == (1, 2)` 为 False）
- Counter 与 dict 互比在 3.9 和 3.10 有什么差异？（没有差异，两版都走 dict 语义：Counter(a=2) == {'a': 2} 为 True，带零计数条目的不等；变的是 Counter 互比——3.9 零计数条目参与比较，3.10 起缺失按零计）

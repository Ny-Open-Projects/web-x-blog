---
title: "[Q1275] 泛型类的自引用：Node[T] 的孩子还是 Node[T]"
date: 2026-11-17
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q1275 · 泛型类的自引用：Node[T] 的孩子还是 Node[T]

> 难度：★★★☆☆ | 标签：typing，泛型，数据结构

**问**：泛型树的节点类怎么写，才能让 `Node[int]` 的 children 静态上就是 `list[Node[int]]`?自引用注解为什么会 ForwardRef?

**答**：标准写法是 `class Node(Generic[T])`,dataclass 写法下字段注解 `children: list[Node[T]] = field(default_factory=list)`（普通类则写在 `__init__` 里 `self.children: List[Node[T]] = []`，本卡 demo 就是这种），类体执行到自引用那一行时 `Node` 这个名字还没绑定，裸写 `Node[T]` 会报 NameError，所以要写成字符串 `"Node[T]"`，或者加 `from __future__ import annotations` 让所有注解延迟求值，自引用就不再需要引号。运行时 `Node[int]` 与 `Node[str]` 是两个不同的参数化别名，但创建出来的实例都属于同一个 Node 类，类型参数纯静态存在，不产生任何运行时开销，这是「泛型是文档，不是运行时机制」的最好例证。坑在于 isinstance:`isinstance(node, Node[int])` 直接抛 TypeError，运行时判断永远只到 `Node`。方法签名里可以直接用类级的 T（泛型类的方法天然看得见类型参数，不用再参数化）；3.11+ 要表达「返回自身同类」用 `typing.Self`(Q1269)。

```python
# file: code/01_语言核心与底层/q1275_generic_tree.py
from __future__ import annotations

from typing import Generic, List, TypeVar

T = TypeVar("T")


class Node(Generic[T]):
    def __init__(self, value: T) -> None:
        self.value = value
        self.children: List[Node[T]] = []   # 自引用:延迟求值

    def add(self, child: Node[T]) -> Node[T]:
        self.children.append(child)
        return child


def total(node: Node[int]) -> int:
    return node.value + sum(total(c) for c in node.children)


if __name__ == "__main__":
    root = Node(1)
    a = root.add(Node(2))
    root.add(Node(3))
    a.add(Node(4))
    print("sum:", total(root))
    try:
        isinstance(root, Node[int])
    except TypeError as e:
        print("isinstance 到参数化类抛 TypeError:", e)
    print("运行时只能判到裸类:", isinstance(root, Node))
```

**追问**：1) 3.12 的 PEP 695 有什么改善？`class Node[T]: ...` 语法直接声明类型参数，作用域与惰性求值内建，不再需要 Generic 基类与模块级 TypeVar。2) 自引用泛型的成立条件？类体注解里引用自身要么用字符串前向引用、要么加 from `__future__` import annotations、要么 3.12 语法；运行时注解不解析就互不干扰。3) 惰性机制？3.12 类型参数作用域内建、按需求值；3.10- 的 Generic[T] + 字符串引用靠 get_type_hints 递归解析，要有终止条件。4) 生产陷阱？用 Generic[T] 写法时（含 3.11/3.12）裸写 `child: Node[T]` 在类体就报 NameError，要加 future import 或写成字符串，换成 3.12 的 PEP 695 语法才消失；协变 TypeVar 用于参数位置被检查器拒绝(Q460)；运行时解析递归注解性能差。

## 背诵要点

- 标准写法 `class Node(Generic[T])` 加 `children: list[Node[T]]`，配合 `from __future__ import annotations` 让注解延迟求值，自引用不用写引号。
- `Node[int]` 与 `Node[str]` 是不同的参数化别名，实例运行时都属于同一个 Node 类，类型参数纯静态，没有任何运行时开销。
- `isinstance(node, Node[int])` 非法（抛 TypeError），运行时判断只能到 `Node`；参数化泛型不能用于 isinstance/issubclass。

## 复盘追问

- （PEP 695 的 `class Node[T]:` 在作用域和惰性求值上具体解决了 `Generic[T]` 的什么痛点，`__type_params__` 又暴露了什么？）
- （`get_type_hints(Node)` 每次调用都要重建自引用类型，这在热路径上代价多大，能否缓存？）

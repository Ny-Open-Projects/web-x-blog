---
title: "[Q7912] Protocol结构化子类型与runtime_checkable坑"
date: 2026-12-23
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7912 · Protocol结构化子类型与runtime_checkable坑

> 难度：★★★☆☆（P5） | 标签：typing、Protocol、ABC、runtime_checkable

**问**：`Protocol` 与 `ABC` 有什么本质不同？为什么 `@runtime_checkable` 的 `isinstance` 只查成员存在、不校验签名，会带来什么坑？

**答**：结论：ABC 要求显式继承或 `register`，是名义子类型；`Protocol` 是结构化子类型（静态鸭子类型），只要属性/方法形状匹配就算实现，不需要继承。`@runtime_checkable` 让 `isinstance` 可用，但只检查成员是否存在（有同名方法就可通过），不检查参数个数、类型和返回值；带数据成员的 Protocol 还不能 `issubclass`（会 TypeError）。
- **取舍**：运行时 `isinstance(x, SomeProtocol)` 只适合粗筛或调试，不能替代真实参数校验——签名不符的对象照样通过，调用时才炸。Protocol 定义要窄（接口隔离），方法越少越容易被第三方自然满足；需要运行时强制契约就用 ABC 或显式校验函数。
- **实战**：依赖注入里按 Protocol 接收参数，用静态检查器保证形状；只有真正要做运行时分派（比如插件注册）才加 `@runtime_checkable`，并补一层调用前校验。

```python
from typing import Protocol, runtime_checkable


@runtime_checkable
class Speaker(Protocol):
    def speak(self, text: str) -> str: ...


class Duck:
    def speak(self, text: str) -> str:
        return "quack:" + text


class Robot:
    # 签名完全不对: 少了参数, 但方法名存在
    def speak(self) -> str:
        return "beep"


class Stone:
    pass


d, r, s = Duck(), Robot(), Stone()
print("Duck:", isinstance(d, Speaker), "| Robot:", isinstance(r, Speaker), "| Stone:", isinstance(s, Speaker))
assert isinstance(d, Speaker)
assert isinstance(r, Speaker), "runtime_checkable 只看成员存在, 不校验签名"
assert not isinstance(s, Speaker)

# 签名不符要到调用才暴露
try:
    r.speak("hello")
except TypeError as e:
    print("Robot 调用才炸:", e)

# 带数据成员的 Protocol 不能 issubclass
try:
    @runtime_checkable
    class HasId(Protocol):
        id: int
    issubclass(Duck, HasId)
except TypeError as e:
    print("data protocol issubclass 限制:", e)
```

**追问**：1) 为什么 `Protocol` 不能用 `isinstance` 做类型校验还人人爱用？(答：它服务静态检查器，零运行时开销、无需改动被依赖方；运行时校验是另一件事，应显式做) 2) 抽象基类 ABC 的 `register` 虚拟子类有什么副作用？(答：类没有实现方法也能被认作子类，运行时 `isinstance` 通过但调用可能 AttributeError，等于把契约交给调用方；也影响方法解析顺序的直觉)

## 背诵要点

- ABC 名义子类型（要继承/注册）；Protocol 结构化子类型（形状匹配，无需继承）。
- `runtime_checkable` 的 `isinstance` 只查成员存在，不校验签名；带数据成员不能 `issubclass`。
- 运行时契约用 ABC 或显式校验；静态形状用 Protocol，且接口要窄。

## 复盘追问

- 插件系统用 `isinstance(obj, PluginProtocol)` 过滤后仍报 TypeError missing argument，原因？（提示：runtime_checkable 只查方法名，不查签名）
- 为什么给 Protocol 加一个 `id: int` 数据成员后 `issubclass` 开始抛 TypeError？（提示：数据成员无法在类对象上无实例地检查，CPython 禁止数据 Protocol 的 issubclass）

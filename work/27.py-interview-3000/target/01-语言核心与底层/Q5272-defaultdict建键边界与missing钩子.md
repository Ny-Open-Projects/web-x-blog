---
title: "[Q5272] defaultdict 的 default_factory 边界：[] 建键、get 不建与 __missing__ 钩子"
date: 2026-11-25
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5272 · defaultdict 的 default_factory 边界：[] 建键、get 不建与 __missing__ 钩子

> 难度：★★★★☆（P6） | 标签：collections、defaultdict、`__missing__`、建键副作用、内存

基线：CPython 3.12.2，纯标准库；对比 `[]`、`.get()`、`in`、`setdefault` 四条读取路径的建键副作用，并自定义 `__missing__` 实现受控建键。

**问**：一个聚合服务用 `defaultdict(list)` 按用户聚合事件，跑了三天内存涨了 8G。排查发现某段「探测用户是否存在」的代码写的是 `if user_id not in groups: pass`，没问题；但另一段写的是 `groups[user_id]` 只为判空，把**从未发过事件的用户也建了空列表**，几百万个空 list 就这么堆住了。`defaultdict` 到底在哪些访问路径下会触发 default_factory？`.get()` 和 `in` 为什么安全？能不能让「缺键」时不自动建、由业务显式决定？

**答**：

- **结论**：`defaultdict` 的工厂只在** `__getitem__`（即 `d[key]`）遇到缺键**时触发：调用 `default_factory()`、把结果放进 dict、再返回。`d.get(key)`、`key in d`、`d.keys()` 等读取路径**都不建键**，`d.pop(key, default)` 也不建。另外工厂只在缺键时调用，键存在就直接返回现有值，不会重复创建。想完全接管「缺键」行为，可以子类化 dict 覆写 `__missing__(key)`：`defaultdict` 本身就是「`__missing__` 里调用 `default_factory`」的实现，你自己覆写后可以做到「返回默认但不建键」或「建键前打点审计」。
- **取舍**：`defaultdict(list)` 写聚合代码最顺手，但它是**写语义**的：任何 `d[k]` 都是潜在的建键操作，审查时要把它当一次「隐式写」对待，探测类代码一律用 `in`/`.get()`。工厂选型上 `list`/`int`/`set` 最常见；注意 `default_factory` 为 `None` 时缺键会正常抛 `KeyError`（等价普通 dict），传 `defaultdict(None)` 可用来「临时降级为只读字典」。`__missing__` 自定义虽然灵活，但会把「读路径」变成有副作用的路径，审计与测试成本上升，只在该有真实需求（如惰性加载、缓存穿透计数）时使用。
- **实战**：事故的修复分两步：① 探测代码从 `groups[user_id]` 改为 `user_id in groups`，消灭探测路径的建键；② 聚合入口收口成一个函数，函数内部用 `groups.setdefault(user_id, []).append(evt)`？不，`setdefault` 每次都构造空 list 再可能被丢弃，高频路径上有分配成本；改成显式 `bucket = groups.get(u)` 加 `if bucket is None: bucket = groups[u] = []`。同时加了一个内存断言：聚合结束后 `sum(1 for v in groups.values() if not v)` 必须为 0，CI 里兜底。上线后空桶归零，8G 内存泄漏止血。

下面验证四条读取路径的建键行为、工厂只在缺键时调用、以及自定义 `__missing__` 的「不建键返回默认」。

```python
# defaultdict: 只有 d[key] 缺键才触发 factory; get/in/pop 都不建键
from collections import defaultdict

calls = []

def noisy_list():
    calls.append(1)
    return []

groups = defaultdict(noisy_list)
groups["u1"].append("evt")          # 建键 + factory
before = len(calls)

assert "ghost" not in groups        # in 不建键
print("[1] in 探测后 calls:", len(calls), "(未新增)")
assert len(calls) == before

assert groups.get("ghost") is None  # get 不建键
assert len(calls) == before
assert groups.pop("ghost", None) is None  # pop 不建键
assert len(calls) == before

_ = groups["ghost"]                 # 只有 __getitem__ 建键
print("[2] 取值后 calls:", len(calls), "(factory 调用了一次)")
assert len(calls) == before + 1
assert "ghost" in groups

groups["u1"].append("evt2")         # 键已存在, 不再调 factory
assert len(calls) == before + 1
print("[3] 已存在键不再触发 factory")

# default_factory=None 时缺键抛 KeyError, 等价普通 dict
plain = defaultdict(None)
try:
    plain["k"]
    raise AssertionError("应当抛 KeyError")
except KeyError as exc:
    print("[4] factory=None ->", type(exc).__name__)

# 自定义 __missing__: 返回默认但不建键
class PeekDict(dict):
    def __missing__(self, key):
        return "<default>"          # 只读语义, 不写入

peek = PeekDict(a=1)
print("[5] __missing__ 返回默认但不建键:", peek["nope"], "| keys:", list(peek))
assert peek["nope"] == "<default>" and "nope" not in peek

# defaultdict 本质是 __missing__ 调 factory 的 dict 子类
print("[6] isinstance:", isinstance(groups, dict))
assert isinstance(groups, dict)

print("[7] 结论: 探测用 in/get; 聚合入口收口; 空桶数纳入断言")
```

**追问**：1) `d.setdefault(key, [])` 和 `defaultdict(list)` 的成本差异在哪？ `setdefault` **每次调用都会构造默认值**（哪怕键存在、值被丢弃），高频路径上是白做的分配；`defaultdict(list)` 只有缺键才分配。反过来，`setdefault` 的优势是「对普通 dict 也能用」且语义只作用于本次调用，不会把整个 dict 变成「任何取值都可能建键」的状态。批量聚合用 defaultdict，偶发追加用 setdefault。

2) `__missing__` 在 `dict.get()` 路径上会被调用吗？不会。CPython 的 `dict.get` 走的是「查到就返回、查不到返回 default」的 C 路径，不经过 `__getitem__` 的缺失分支，所以自定义 `__missing__` 也拦不住 `.get()`。同理 `in`、`keys()`、`values()` 都不触发。要拦截所有「可能缺键」的读取，只能规范代码评审：统一用 `d[key]` 取值，让 `__missing__` 成为唯一缺口。

## 背诵要点

- 只有 `d[key]` 缺键才触发 default_factory 并建键；`.get()`/`in`/`pop(key, None)` 都不建键。
- `default_factory=None` 时缺键抛 `KeyError`；`defaultdict` 就是 `__missing__` 调工厂的 dict 子类，可自行覆写接管缺键行为。
- `setdefault` 每次都构造默认值（可能白做）；高频聚合用 defaultdict，探测路径必须用 `in`/`.get()`。

## 复盘追问

- 为什么「探测是否存在」用 `groups[user_id]` 会造成内存泄漏？（缺键时 factory 建了空 list 并写入 dict，探测变成了隐式写，几百万空桶堆住内存）
- 自定义 `__missing__` 有什么审计风险？（读路径获得副作用，日志/监控可能漏掉这次「读取即写入」，需在钩子内显式打点）

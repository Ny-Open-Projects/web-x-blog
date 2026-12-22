---
title: "[Q7220] parametrize 传了同一个 list：用例为什么会互相污染"
date: 2026-11-23
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7220 · parametrize 传了同一个 list：用例为什么会互相污染

> 难度：★★★★☆（P6） | 标签：pytest、parametrize、可变对象、测试隔离

基线：Python 3.12；pytest 7/8 `@pytest.mark.parametrize`；纯 Python 模拟收集与执行。

**问**：参数化里先定义了 `BASE: list = []`，再写 `@pytest.mark.parametrize("bucket", [BASE, BASE])`，两个用例都是「往 bucket 里加一个元素，断言长度 1」。单独跑都过，一起跑第二个必挂；装了 `pytest-randomly` 打乱顺序后又时过时挂。两个用例为什么共用一个 bucket？直接写 `[[], []]` 会不会也这样？还有哪些同类坑？

**答**：
- **结论**：`parametrize` 的参数列表在**收集阶段求值一次**，列表里的每个对象**原样传入、不拷贝**。`[BASE, BASE]` 里两个元素是同一个 list，两个用例拿到的就是同一块内存，第一个用例 append 之后，第二个看到的是脏状态。直接写 `[[], []]` 是两个独立字面量、**两个不同对象**，不会共享——排查这类问题时先确认参数列表里到底引用了几个对象。同类坑还有：① 模块级 dict/list 被引用进参数列表；② `pytest.fixture(params=[...])` 的某个可变参数被多个测试函数共用，前一个测试改了后一个遭殃；③ 用例改了参数对象没还原，`pytest-rerunfailures` 这类重跑插件复跑同一用例时，拿到的还是那个被改过的对象。一旦用例修改参数对象，后续用例看到脏状态，表现为**顺序依赖的 flaky**。
- **取舍**：参数化适合「不可变输入」（数字、字符串、tuple、frozen dataclass）；可变输入要么用**工厂函数**（每个用例调用一次生成新对象），要么在 fixture 里做深拷贝，要么把「构造」和「断言」分离。给每个参数加 `ids=` 能提高可读性，但 id 不解决共享问题。
- **实战**：① 参数用 `lambda: []` / `functools.partial` 这类工厂，用例内调用；② 必须在参数里放可变对象时，在用例开头 `copy.deepcopy`；③ 用 `pytest-randomly` 打乱顺序跑一遍，暴露顺序依赖；④ 断言前先断言「输入是干净的」（长度/内容），把污染变成显式失败而不是玄学。

```python
"""模拟 parametrize 的收集/执行：同一个可变对象被多个用例复用。"""
import copy
from typing import Callable


def parametrize(values: list) -> Callable:
    def deco(fn: Callable) -> Callable:
        fn.params = values          # 收集阶段一次性绑定
        return fn
    return deco


def run(fn: Callable) -> list[str]:
    results = []
    for i, value in enumerate(fn.params):
        try:
            fn(value)
            results.append(f"case{i}: PASS")
        except AssertionError as e:
            results.append(f"case{i}: FAIL ({e})")
    return results


SHARED: list[int] = []


@parametrize([SHARED, SHARED])       # 同一个 list 被引用两次
def test_shared(bucket: list[int]) -> None:
    bucket.append(1)
    assert len(bucket) == 1, f"bucket 被污染，长度={len(bucket)}"


@parametrize([lambda: [], lambda: []])   # 工厂：每次生成新对象
def test_factory(make_bucket) -> None:
    bucket = make_bucket()
    bucket.append(1)
    assert len(bucket) == 1


@parametrize([{"tags": []}, {"tags": []}])
def test_deepcopy(payload: dict) -> None:
    local = copy.deepcopy(payload)      # 用例内隔离
    local["tags"].append("x")
    assert len(payload["tags"]) == 0


if __name__ == "__main__":
    print("共享可变对象:", run(test_shared))
    print("工厂函数    :", run(test_factory))
    print("深拷贝      :", run(test_deepcopy))
    print("结论：参数在收集期求值；可变输入要用工厂或 deepcopy")
```

**追问**：1) 为什么 `pytest-xdist` 下这类污染有时反而「消失」了？
→ 解析：xdist 把用例分发到不同 worker 进程，每个进程有独立的内存空间，模块级可变对象不共享，污染被「进程隔离」掩盖。但同一 worker 内仍可能复现，且 `--dist loadscope`/`loadfile` 的分组方式会改变顺序，导致「本地挂、CI 过」或反之。不能靠 xdist 掩盖隔离缺陷。

2) `parametrize` 的 `ids` 和 `indirect` 分别解决什么问题？
→ 解析：`ids` 只影响用例显示名与报告可读性，不改变对象身份；`indirect=True` 表示参数不直接传给测试函数，而是传给同名 fixture，由 fixture 做构造/清理，这才适合需要 setup/teardown 或每例独立资源的参数化。可变资源应优先走 `indirect` + fixture，而不是直接塞对象。

## 背诵要点

- parametrize 参数在收集阶段求值一次且原样传入不拷贝；同一个对象在参数列表里出现多次（或被多个测试共用）时，修改会污染后续用例，表现为顺序依赖的 flaky。
- [[], []] 是两个不同对象不会共享，真正危险的是模块级对象复用、params 引用同一 dict/list，或 fixture params 共享。
- 可变输入用工厂函数（lambda: []）或用例内 deepcopy；用 pytest-randomly 暴露顺序依赖，断言前先校验输入干净。

## 复盘追问

- 为什么 `[BASE, BASE]` 的两个用例会共用一个 bucket，而 `[[], []]` 不会？
- 用工厂函数或 deepcopy 怎么消除参数对象在用例之间的共享？

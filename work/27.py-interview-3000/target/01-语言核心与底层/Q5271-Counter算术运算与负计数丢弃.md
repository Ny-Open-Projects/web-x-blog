---
title: "[Q5271] Counter 的算术运算：负计数丢弃、most_common 的并列 tie-break"
date: 2026-11-25
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5271 · Counter 的算术运算：负计数丢弃、most_common 的并列 tie-break

> 难度：★★★★☆（P6） | 标签：collections、Counter、算术运算、most_common、tie-break

基线：CPython 3.12.2，纯标准库；用带零/负计数的两个 Counter 验证 `+ - & |` 四种运算对非正计数的丢弃行为，以及 `most_common` 并列项的排序来源。

**问**：统计各渠道点击量时用了 `Counter`，运营要求「剔除无效渠道后再合并」。同事直接 `counter_a + counter_b`，结果里一个计数为 -3 的脏渠道消失了，另有一个 0 计数渠道也不见了，有人以为是 bug，有人以为是特性。报表组又发现两个并列第 2 名的渠道在两个服务里 `most_common` 顺序不一致，A/B 两侧报表数字对不上。Counter 的加减乘除（`+ - & |`）到底各是什么语义？`most_common` 的并列顺序由什么决定？为什么两个服务会不一致？

**答**：

- **结论**：`Counter` 的四种算术运算都**丢弃结果中非正的计数**（`<=0` 不出现在结果 dict 里）：`+` 是对应键相加，`-` 只保留正差值，`&` 逐键取最小值、`|` 逐键取最大值（取最大时若某边为负也按丢弃规则处理，只在结果非正时剔除）。所以「负/零计数消失」不是 bug 而是算术运算的约定语义；**保留负值要走 `subtract()`/`update()`**，它们是原地累加减，允许结果为负。`most_common(n)` 内部用 `sorted(self.items(), key=itemgetter(1), reverse=True)`（n 较小时用 `heapq.nlargest`），排序 key 只有计数，**并列项的先后顺序由 dict 的插入顺序决定**：而插入顺序来自元素首次出现顺序，两个服务若数据来源/遍历顺序不同（比如一个从日志流、一个从数据库回读），并列项顺序就不同，报表自然对不上。
- **取舍**：算术运算「丢非正」是保守语义（对账、TopK 场景友好），但要清楚它有信息损失：想审计「有多少脏计数被丢了」，先单独查 `[(k, v) for k, v in c.items() if v <= 0]` 再运算，别指望从结果里回推。`most_common` 用于展示没问题，用于**跨服务一致性**必须把并列判定补进排序 key(例如 `(count, key)` 双键排序)或事先约定输入顺序，否则这是隐式契约。n 很大时 `most_common(None)` 等价全量 `sorted`，O(n log n)；只要前 k 个时它走 nlargest，O(n log k)，性能差异在百万级条目上能差一个数量级。
- **实战**：事故一的「消失渠道」复盘：上游对无效渠道回写了 -3 的补偿计数，合并方用 `+` 把它连同 0 计数渠道一起吞了，运营以为渠道清零实际是「被运算丢弃」，数据侧无法解释。修复：合并前显式过滤非正计数并记录日志，保留审计口径；需要「净额可以为负」的报表改用 `subtract()` 后的原始 dict。事故二的并列顺序不一致：修复是报表排序统一为 `sorted(counter.items(), key=lambda kv: (-kv[1], kv[0]))`，计数相同按渠道名升序，两边输出逐字一致。

下面验证四种运算的丢弃行为、subtract/update 的负值保留、most_common 的并列顺序来源。

```python
# Counter: + - & | 丢弃非正计数; subtract 可为负; most_common 并列按插入序
from collections import Counter
from operator import itemgetter

clicks_a = Counter({"ad": 120, "search": 80, "direct": 0, "email": -3})
clicks_b = Counter({"ad": 100, "social": 80})

print("[1] 原始计数:", dict(clicks_a))

merged = clicks_a + clicks_b
print("[2] + 合并:", dict(merged))
assert "email" not in merged and "direct" not in merged
assert merged["ad"] == 220

diff = clicks_b - clicks_a
print("[3] - 差值(只留正):", dict(diff))
assert "ad" not in diff and diff["social"] == 80

common = clicks_a & clicks_b
print("[4] & 逐键最小:", dict(common))
assert common["ad"] == 100 and "social" not in common

union = clicks_a | clicks_b
print("[5] | 逐键最大:", dict(union))
assert union["ad"] == 120 and union["social"] == 80

# subtract 原地减, 允许负值
audit = Counter({"x": 3})
audit.subtract({"x": 5})
print("[6] subtract 后可为负:", dict(audit))
assert audit["x"] == -2
audit.update({"x": 1})
assert audit["x"] == -1

# most_common: 排序 key 只有计数, 并列按 dict 插入序
c = Counter("abracadabra")
mc = c.most_common()
print("[7] most_common:", mc)
assert mc[0] == ("a", 5)
tied = [k for k, v in mc if v == 2]
print("[8] 并列项顺序(插入序):", tied)
assert tied == ["b", "r"], "b/r 计数相同, 按首次出现顺序"

# 跨服务一致的排序: 双 key, 与遍历顺序解耦
stable = sorted(c.items(), key=lambda kv: (-kv[1], kv[0]))
print("[9] 稳定口径:", stable[:3])
assert stable[1][0] == "b" and stable[2][0] == "r"

print("[10] 结论: 算术运算丢非正计数; 跨服务排序必须自带 tie-break")
```

**追问**：1) `most_common(None)` 和 `most_common(10)` 的性能路径有什么区别？ `n is None` 时退化为 `sorted(self.items(), key=itemgetter(1), reverse=True)`，全量排序 O(n log n)；给 n 时用 `heapq.nlargest(n, ...)`，O(n log k)。所以「只要 TopK」时一定传 n，别拿全量列表再切片。另外 `most_common` 每次调用都重新排序，循环里反复取 Top1 应自己维护最大值或缓存结果。

2) `Counter` 相等比较会比较负计数吗？两个 Counter 怎么才算相等？会。`Counter.__eq__`（3.10+ 显式定义）把**缺失元素按 0 计**后比较，负计数照常参与：`Counter({"x": -2}) == Counter({"x": -2})` 为真，`Counter({"x": -2}) == Counter()` 为假，而 `Counter({"x": 0}) == Counter()` 为真（零计数与缺失等价，3.10 起的行为）。也就是「算术结果」与「审计数据」是两套视图：算术运算后的 Counter 丢掉了非正条目，相等判定却计入负值，对账代码里不要拿运算结果反推原始数据。

## 背诵要点

- `+ - & |` 四种运算丢弃结果中 `<=0` 的计数；保留负值用原地 `subtract()`/`update()`。
- `most_common` 排序 key 只有计数，并列项顺序来自 dict 插入序；跨服务一致必须双 key 排序。
- 有 n 时走 `heapq.nlargest`（O(n log k)），n=None 全量 `sorted`（O(n log n)）；`==` 缺失按 0 计、负计数照常参与（`Counter({"x": 0}) == Counter()` 为真）。

## 复盘追问

- 为什么两个服务对同一批数据 `most_common` 顺序不同？（并列计数排序 key 相同，先后由各自 dict 插入序决定，数据来源不同顺序即不同）
- 运营发现某渠道在合并结果里消失，如何定位是丢弃还是清零？（先扫 `c.items()` 里 `v<=0` 的条目并落审计日志，再执行算术运算）

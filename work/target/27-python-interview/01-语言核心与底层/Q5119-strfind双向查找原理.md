---
title: "[Q5119] str.find 双向子串查找原理"
date: 2026-11-21
categories: [Python语言核心]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q5119 · str.find 双向子串查找原理

> 难度：★★★★★ | 标签：原理深挖， str, 算法

**问**：`"x" in s`、`s.find(sub)`、`s.index(sub)` 底层是 KMP 吗？CPython 用什么子串查找算法，为什么它对「长模式」和「随机文本」都稳？什么时候会退化到平方级？

**答**：结论：**不是 KMP**。CPython 的 `str.find`/`in`（`stringlib/fastsearch.h`）是一套混合策略：a) 小规模输入（文本 < 2500，或模式 < 6，或模式 < 100 且文本 < 30000）走默认路径：Boyer-Moore-Horspool 式的「跳表」移位（按窗口末字符在模式里出现的位置整段跳过）加 Bloom 过滤；b) 大输入切换到 **Crochemore-Perrin「双向」（Two-Way）算法**：先对模式做**关键因子分解**（critical factorization，找最长重复后缀切点），从切点向后比对、失配时按切点周期**双向移位**（正向跳周期或反向用后缀信息），保证 O(n+m) 且**不需要 O(m) 额外表**（对比 KMP 的 next 数组）。Two-Way 的卖点：最坏线性、常数小、零辅助内存，这就是 CPython 不选 KMP 的原因（KMP 要预计算前缀表，且实际常数更大）。退化为平方级的场景：只有默认路径才可能是 O(n·m)，而它被限制在上面那几个小规模条件里，比较次数有上限、实战中可以忽略；其余输入都走 Two-Way（或其自适应变体），最坏线性——实测大文本上模式从 500 涨到 4000 耗时基本持平、规模翻倍耗时线性。另一个工程细节：**bytes 与 str 走同一套 fastsearch 但 memchr 优化不同**；多字节编码（UTF-16/32 kind）下比较按 kind 宽度整块进行（Q1264 的 kind 布局在这里兑现收益）。

```python
# 行为层验证：find/index/in 三者关系与成本差异
s = "hello world" * 1000
sub = "world"

print(s.find(sub), s.index(sub), sub in s)   # 三者同一查找内核，不同失败语义
print(s.find("xyz"))                          # -1 不抛
try:
    s.index("xyz")
except ValueError as e:
    print("index 失败:", e)

# 定位差异：find 只给首个位置，全部位置要自己推进
import re
positions = []
i = s.find(sub)
while i != -1:
    positions.append(i)
    i = s.find(sub, i + 1)
print("出现次数:", len(positions), "首/尾:", positions[0], positions[-1])

import timeit

# worst case 只存在于默认路径的小规模输入上; 大输入走 Two-Way, 最坏线性
# 对抗输入: 文本全是 'a', 模式 'b' + 'a' * (m - 1), 每个位置都要比到模式开头才失配
def us(hay, needle, n=200):
    return timeit.timeit(lambda: hay.find(needle), number=n) / n * 1e6

big = "a" * 10000                        # n >= 2500 且 m >= 100: 走 Two-Way
for m in (500, 1000, 2000, 4000):
    print(f"大文本 n=10000, 模式长 {m:>4}: {us(big, 'b' + 'a' * (m - 1)):6.1f}µs/次  <- 模式变长耗时基本持平")

for k in (5000, 10000, 20000, 40000):    # 规模翻倍, 耗时跟着翻倍: 线性
    hay = "a" * k
    print(f"规模 n={k:>5}: {us(hay, 'b' + 'a' * (k // 2 - 1), 100):6.1f}µs/次")

# 默认路径的边界: 同样的对抗输入, 文本 2400(走默认)比 2500(走 Two-Way)更慢
needle = "b" + "a" * 299
print(f"模式长 300: n=2400 {us('a' * 2400, needle, 1000):5.1f}µs vs n=2500 {us('a' * 2500, needle, 1000):5.1f}µs  <- 跨过 2500 切到 Two-Way")
short = "b" + "a" * 98
print(f"模式长  99: n=29999 {us('a' * 29999, short, 500):5.1f}µs vs n=30001 {us('a' * 30001, short, 500):5.1f}µs  <- 模式 <100 时 30000 是另一道分界")

# 模式长度跨越策略切换：短模式默认路径 vs 长模式 Two-Way
mix = ("abcdefgh" * 200_000)           # 1.6MB 文本
for m in ("ab", "abcdefgh" * 4, "abcdefgh" * 1000):
    t = timeit.timeit(lambda: mix.find(m), number=200)
    print(f"混合文本 模式长 {len(m):>6}: {t/200*1e3:.3f}ms/次")

# 无算法保证的对比：朴素 O(n*m) 在对抗输入下按 n*m 付账（原理示意）
def naive(hay, needle):
    n, m = len(hay), len(needle)
    return next((i for i in range(n - m + 1) if hay[i:i+m] == needle), -1)

adv_hay, adv_needle = "a" * 2400, "b" + "a" * 1999
print("naive 结果与 find 一致:", naive(adv_hay, adv_needle) == adv_hay.find(adv_needle))
t_naive = timeit.timeit(lambda: naive(adv_hay, adv_needle), number=5) / 5
print(f"同一对抗输入: naive {t_naive*1e3:.2f}ms vs find {us(adv_hay, adv_needle, 1000)/1000:.4f}ms")
```

**追问一层**：为什么 Two-Way 需要 critical factorization？切点的「周期」（period）在失配移位里起什么作用？
**追二层**：3.11 的 PEP 659 自适应特化会不会把 `in` 的查找路径也特化（如常驻 kind 的 SIMD 化 memchr）？`bytes.find` 与 `str.find` 在非 ASCII 下性能差异怎么解释（引 Q1264）？

## 背诵要点
- CPython 子串查找是 Crochemore-Perrin Two-Way，非 KMP：最坏 O(n+m) 且零辅助表。
- 小规模输入（文本 < 2500，或模式 < 6，或模式 < 100 且文本 < 30000）走 Horspool 跳表 + Bloom 过滤的默认路径，大输入切 Two-Way(critical factorization + 周期移位)；可能的 O(n·m) 只限默认路径的小规模输入，其余最坏线性。
- find 失败返回 -1，index 抛 ValueError；全量定位要自己推进 start。
## 复盘追问
- 网关做关键词过滤用几十个 `in` 循环还是合并成一个 Aho-Corasick？提示：模式数多时多模式自动机才能线性。
- 线上「在 100MB 日志里 find 一个词很慢」怎么定位？提示：先确认是查找本身还是解码成 str 的成本（bytes 直接 find 省解码）。
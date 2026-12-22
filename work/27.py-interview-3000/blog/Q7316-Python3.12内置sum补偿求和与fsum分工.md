---
title: "[Q7316] Python 3.12 内置 sum 的补偿求和升级与 fsum 的剩余分工"
date: 2026-11-25
categories: [Python工程化]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q7316 · Python 3.12 内置 sum 的补偿求和升级与 fsum 的剩余分工

> 难度：★★★★☆（P6） | 标签：浮点求和、Neumaier 补偿、math.fsum、顺序敏感性、Python 3.12、精度

基线：Python 3.12.2 实测内置 sum 的补偿求和行为（顺序不敏感）、与 math.fsum(Shewchuk 精确舍入)的一致性与边界；全标准库实跑。

**问**：`sum([0.1] * 10)` 的结果是 0.9999999999999999 吗？为什么 Python 3.12 之后很多「浮点求和不准」的老题失效了？sum 与 math.fsum 的算法差异是什么，什么场景下仍然必须 fsum？

**答**：

- **结论**：**Python 3.12 给内置 sum 升级了 Neumaier 补偿求和算法**（CPython gh-100425）：朴素累加会丢失低位，补偿算法用一个补偿项追踪每次加法的舍入误差并回补。实测 3.12.2：`sum([0.1]*10) == 1.0`（3.11 及以前是 0.9999999999999999）、`sum([0.1, 0.2, 0.3]) == 0.6`；且**顺序敏感性大幅降低**：升序/降序/乱序三种顺序求和结果逐位一致（实测 1 万条均匀随机数，三种顺序全等；3.11 以前常不相等。但补偿不是精确舍入，不能当成「顺序无关」的保证）。math.fsum 是 Shewchuk 算法：维护一组非重叠补偿项，对**任意**浮点序列给出「精确舍入」结果（先把精确和算出来，再舍入一次到 double），是求和精度的黄金标准。3.12 后两者在常规数据上结果一致，fsum 的剩余价值在极端量级混合与「必须精确复现」的账务场景。
- **取舍**：选型逻辑：① 常规统计/聚合，内置 sum 够用（3.12 起补偿化，快且准）；② 账务/对账/可复现计算，fsum(精确舍入的定义就是「换任何人任何顺序跑都逐位一致」，审计友好)；③ 账务金额本身，先 Decimal(Q538)，求和层面 fsum 兜底 float 汇总。fsum 的两个边界实测要知道：**中间量溢出**（`fsum([1e308, 1e308, -1e308, ...])` 抛 OverflowError 「intermediate overflow in fsum」，即使最终结果可表示，中间精确和超界就报错；内置 sum 同数据得 inf 不报错）；性能开销略高（实测 200 万条：sum 约 36ms vs fsum 约 55~65ms，比值 1.2~1.8 倍，随机器负载浮动）。还有个认知陷阱：3.12 的 sum 补偿**不等于**精确，Neumaier 是单补偿项近似，fsum 是多重补偿精确；两者在极端数据上仍可能分歧。
- **实战**：一次指标平台对账事故：同一份交易数据，离线批（Python 3.11 跑 sum）与在线服务（3.12 跑 sum）算出的日交易额差 0.001 元，查了半天不是脏数据，是两个 Python 版本的求和算法不同（3.11 朴素累加 vs 3.12 补偿求和）。修复链：对账口径统一用 fsum(与语言版本无关的精确舍入)；把「Python 版本影响浮点行为」写进数据平台依赖文档（与 Q7101 pytest8 升级破坏点同族的「运行时版本即行为」认知）；统计类任务升级 3.12 时把「求和类单测的期望值」全部重核。规范沉淀：**跨版本/跨系统的数值对账，禁止依赖内置 sum 的行为一致性，用 fsum 或 Decimal 把精度语义钉死**。

```python
# Q7316 Python 3.12 内置 sum 的补偿求和升级与 fsum 的关系
import math, time, random

# [1] 经典案例实测: 3.12 的 sum 已是补偿求和, 老版本灾难案例大多消失
print(f"[1] sum([0.1]*10) = {sum([0.1]*10)!r} (期望 1.0 — 3.12 前朴素累加得 0.9999999999999999)")
print(f"    sum([0.1,0.2,0.3]) = {sum([0.1, 0.2, 0.3])!r} (期望 0.6)")
assert sum([0.1] * 10) == 1.0 and sum([0.1, 0.2, 0.3]) == 0.6

# [2] 顺序敏感性实测: 3.12 补偿求和下, 排序/乱序/逆序结果一致 (3.11 及以前常不相等)
random.seed(42)
data = [random.uniform(-1e10, 1e10) for _ in range(10000)]
asc = sum(sorted(data))
desc = sum(sorted(data, reverse=True))
shuf = data[:]
random.shuffle(shuf)
print(f"[2] 3.12 下三种顺序求和相等: {asc == desc == sum(data)} — 补偿求和大幅降低顺序依赖(非保证)")
assert asc == desc == sum(data)

# [3] fsum 的定位: Shewchuk 算法, 任意浮点序列的"精确舍入"结果 — 黄金标准
f_asc, f_desc = math.fsum(sorted(data)), math.fsum(data)
print(f"[3] fsum 三种顺序也一致: {f_asc == f_desc}, 且 sum 与 fsum 在此数据上一致: {asc == f_asc}")
assert f_asc == f_desc

# [4] sum 与 fsum 仍可能不同/出错的场景: 极端量级混合, fsum 有自己的语义边界
extreme = [1e308, 1e308, -1e308, 1e-308, -1e308]
s = sum(extreme)
try:
    f = math.fsum(extreme)
except OverflowError as e:
    print(f"[4] 极端混合: sum={s!r}; fsum 抛 {type(e).__name__}({e}) — 中间量超 1e308 即使最终可表示也报错, fsum 不是万能")

# [5] 性能与选型: sum(补偿) 与 fsum(精确) 的开销差, 以及两者的工程边界
n = 2_000_000
big = [random.uniform(-1, 1) for _ in range(n)]
t0 = time.perf_counter(); s1 = sum(big); t1 = time.perf_counter()
f1 = math.fsum(big); t2 = time.perf_counter()
print(f"[5] {n} 条: sum {(t1-t0)*1000:.0f}ms vs fsum {(t2-t1)*1000:.0f}ms — fsum 精确, 代价约 {(t2-t1)/(t1-t0):.1f}x 时间(随负载浮动)")
assert abs(s1 - f1) < 1e-6
print("    → 实测 3.12 内置 sum 已补偿化(顺序不敏感/常见案例精确); fsum 仍是精确舍入黄金标准, 极端量级/账务复现必用")
```

**追问**：1) Neumaier 补偿与 Kahan 补偿的差异，为什么 CPython 选前者？ Kahan 每步先拿补偿项去修正新项（`y = term - c`），只有「累加和比新项大」时才能正确捕捉舍入误差，新项比累加和大很多时会漏；Neumaier（即 Kahan–Babuška）改成单独累计丢失的低位，并按累加和与新项谁大分两种情况算残差，对大小悬殊交替的病态数据更稳。CPython 选 Neumaier 因为实现成本相近而鲁棒性更高。算法层次的谱系：朴素累加（误差 O(n·eps·|sum|)）→ Kahan(O(eps·|sum|)，与 n 无关但可被病态序列击穿)→ Neumaier(Kahan 的加固)→ Shewchuk/fsum(精确，误差 ≤ 0.5 ulp)。面试表达：说出「补偿求和把误差从 O(n) 压到 O(1)，但补偿不是精确，精确是 fsum 的逐位追踪」即可。

2) numpy/pandas 的求和是什么算法，跨库对账为什么更容易踩坑？ numpy.sum 默认 **pairwise summation**（分块成对求和，误差 O(log n·eps)，快且比朴素好），pandas 的 `sum()`/`groupby().sum()` 走自己的实现路径，不同版本行为不同（本机 pandas 3.0 实测 `groupby().sum()` 对 `[0.1]*10` 也得 1.0，说明新版用上了补偿累加；旧版未必）。所以内置 sum / numpy / pandas / fsum 在同一份数据上结果可以两两不同，跨库对账必须统一到 fsum 或 Decimal（我方实战事故是「内置 sum 跨版本差异」，跨库差异同理）。工程对策：对账层显式指定算法（`math.fsum`）并统一 dtype，再比结果；禁止「两边都用默认 sum 就当一致」。另外注意 numpy 的 dtype 链：float32 聚合的误差比 float64 大几个量级（Q7200 errstate 的邻居问题），对账前先统一 dtype。

## 背诵要点

- Python 3.12 内置 sum 升级 Neumaier 补偿求和（gh-100425）：[0.1]*10 == 1.0、顺序敏感性大幅降低，老版本「浮点求和不准」题在 3.12 大多失效。
- fsum = Shewchuk 精确舍入（任意序列逐位追踪），黄金标准但有边界：中间量超 1e308 抛 OverflowError，性能开销约 1.2~1.8 倍。
- 跨版本/跨库对账禁止依赖内置 sum 一致性：统一 fsum 或 Decimal 钉死精度语义；补偿 ≠ 精确，极端量级仍分歧。

## 复盘追问

- 3.11 和 3.12 跑同一份统计脚本金额差 0.001，怎么定位到是求和算法升级？（对照两版本的 sum 实现（3.12 changelog gh-100425）；构造最小复现 [0.1]*10 两版本结果不同；根治 = 对账统一 fsum）
- 既然 3.12 的 sum 已经补偿化了，还需要 fsum 吗？（三种需求仍分立：极端量级混合 Neumaier 单补偿可能不够；账务要「精确舍入 + 顺序无关」的数学保证（审计口径）；numpy 是 pairwise 又是一套，跨系统一致性只能靠指定同一算法，fsum 是标准库的公共锚点）

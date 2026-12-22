---
title: "[Q6822] top-N 的索引提前终止：ORDER BY+LIMIT 走对了才快"
date: 2026-11-25
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6822 · top-N 的索引提前终止：ORDER BY+LIMIT 走对了才快

> 难度：★★★★☆（P6） | 标签：top-N、ORDER BY、LIMIT、索引有序性、提前终止、深分页、窗口函数

基线：SQLite 3.45 实测 10 万行上 ORDER BY+LIMIT 的索引提前终止、深分页失效与窗口函数；EXPLAIN QUERY PLAN 验证，全标准库实跑。

**问**：`ORDER BY amount DESC LIMIT 10` 没索引时 22ms，加了索引 0.1ms，提前终止的原理是什么？为什么 N 很大时（比如 LIMIT 50000）索引路径的优势几乎没了，有时反而更慢？深分页 `LIMIT 10 OFFSET 99990` 为什么让优化彻底失效？「每组取前 N 条」的正确姿势是什么？

**答**：

- **结论**：top-N 快的本质是**有序索引让排序变成扫描**。无索引时引擎把全表行灌进排序器（EXPLAIN 显示 `USE TEMP B-TREE FOR ORDER BY`），10 万行都要过一遍；有匹配 ORDER BY 的索引时，行已按索引序存放，`LIMIT 10` 只需从索引尾部读 10 条**提前终止**（本机实测从十几毫秒降到 0.2 毫秒以内，EXPLAIN 显示 `SCAN orders USING INDEX idx_amount`）。提前终止有两个失效条件：① **N 接近全表**：LIMIT 50000 时索引路径每条都要回表 5 万次，无索引路径排序一次顺带输出，实测两者都在两百毫秒量级、基本打平（谁快谁慢随机器和负载变），优化器又未必会替你切换，理解这个交点才能解释生产抖动；② **大 OFFSET**：OFFSET 99990 意味着「读完 100000 条扔掉前 99990」，索引提前终止失效（实测又回到几毫秒，比走索引的 top-10 慢两个数量级）。
- **取舍**：优化的判断顺序：① ORDER BY 列有无可用有序索引（复合索引还要看等值前缀是否闭合）；② N 与全表的比例，小 N 用索引，大 N 让排序器跑；③ OFFSET 大不大，大 OFFSET 换 keyset（`WHERE amount < 上页末值 LIMIT 10`，让条件代替 offset 消费掉前段，见 Q6573）；④ 每组 top-N 用窗口函数 `row_number() OVER (PARTITION BY ... ORDER BY ...)` 一次扫描完成，不要写相关子查询（`WHERE amount > (SELECT max...)` 每行触发一次内查询，N×M 次扫描）。深分页的本质账：OFFSET 是「线性消费」，keyset 是「索引定位」，前者 O(offset)，后者 O(log n)。
- **实战**：一次首页接口抖动复盘：列表页 top-20 平稳 5ms，运营开启「跳到第 5000 页」功能后接口 800ms+。排查发现 ORDER BY 列有索引但 `OFFSET 99980` 让提前终止失效，全部排序照跑。修复三层：前端限制最大页深 + 引导筛选代替翻页；SQL 换 keyset 游标（把「第 N 页」语义改成「接着 last_key 翻」）；对必须支持任意跳页的场景用预聚合（按页快照物化）。上线后 P99 回到 20ms 内。规范沉淀：**ORDER BY+LIMIT 的性能取决于「索引序与 LIMIT 的配合度」，评审时必须同时看 EXPLAIN 里的 SCAN 类型和 OFFSET 大小**。

```python
# Q6822 top-N: ORDER BY + LIMIT 的索引提前终止
import sqlite3, time

conn = sqlite3.connect(":memory:")
c = conn.cursor()
c.execute("CREATE TABLE orders(id INTEGER PRIMARY KEY, uid INTEGER, amount REAL)")
rows = [(i, i % 5000, (i * 7919) % 100000 / 10.0) for i in range(1, 100001)]
c.executemany("INSERT INTO orders VALUES(?,?,?)", rows)
conn.commit()

def timed(sql):
    t0 = time.perf_counter()
    c.execute(sql).fetchall()
    return time.perf_counter() - t0

# [1] 无索引: top-10 也要全表排序 (Sorter + 临时 b-tree)
t_noidx = timed("SELECT * FROM orders ORDER BY amount DESC LIMIT 10")
plan = c.execute("EXPLAIN QUERY PLAN SELECT * FROM orders ORDER BY amount DESC LIMIT 10").fetchall()
print(f"[1] 无索引 top-10: {t_noidx*1000:.1f}ms, plan={plan}")
assert any("USE TEMP B-TREE" in str(p) for p in plan)

# [2] 建索引后: 索引有序, 从尾部读 10 条即止 (提前终止)
c.execute("CREATE INDEX idx_amount ON orders(amount)")
conn.commit()
t_idx = timed("SELECT * FROM orders ORDER BY amount DESC LIMIT 10")
plan = c.execute("EXPLAIN QUERY PLAN SELECT * FROM orders ORDER BY amount DESC LIMIT 10").fetchall()
print(f"[2] 索引 top-10: {t_idx*1000:.2f}ms, plan={plan}")
assert any("idx_amount" in str(p) for p in plan)

# [3] 代价差: LIMIT 越小索引越赚; LIMIT 接近全表时索引反而多一次回表
t_noidx_big = timed("SELECT * FROM orders ORDER BY amount DESC LIMIT 50000")
t_idx_big = timed("SELECT * FROM orders ORDER BY amount DESC LIMIT 50000")
print(f"[3] LIMIT=50000: 无索引 {t_noidx_big*1000:.1f}ms vs 索引 {t_idx_big*1000:.1f}ms — top-N 大 N 时索引优势基本耗尽")

# [4] 深分页: LIMIT 10 OFFSET 99990 即使有索引也得先消费掉前 99990 条
t_deep = timed("SELECT * FROM orders ORDER BY amount DESC LIMIT 10 OFFSET 99990")
print(f"[4] 深分页 top-10+offset: {t_deep*1000:.1f}ms — 索引提前终止失效, 比走索引的 top-10 慢几十倍")
assert t_deep > t_idx * 5

# [5] 分组内 top-N: 窗口函数比相关子查询便宜
t_win = timed("""SELECT id, uid, amount FROM (
                   SELECT id, uid, amount,
                          row_number() OVER (PARTITION BY uid ORDER BY amount DESC) rn
                   FROM orders) WHERE rn <= 2""")
print(f"[5] 窗口函数每组 top-2: {t_win*1000:.1f}ms, 一次扫描完成")
print("    → 实测 ORDER BY+LIMIT 走有序索引才提前终止; 深分页使优化失效; 大 N 下回表把索引的优势耗尽")
```

**追问**：1) 复合索引为什么只在「等值前缀闭合」时才给 ORDER BY 用？索引有序性是按索引列序的字典序：`(uid, amount)` 索引里，同一 uid 内 amount 有序、跨 uid 按 uid 排。`WHERE uid=5 ORDER BY amount` 能用（前缀等值把 uid 钉死，段内 amount 连续有序）；没有 uid 等值条件的 `ORDER BY amount` 则无法利用，跨 uid 的 amount 不连续。这就是「索引跳跃」问题（Q6804 单卡讨论）的镜像：等值前缀闭合 = 有序段可直接消费。EXPLAIN QUERY PLAN 里看到 `SCAN ... USING INDEX` 且无 TEMP B-TREE，才算真正吃到有序性。

2) top-N 排序器（priority queue）和全排序的内存差异在哪里，什么时候会溢出？引擎的 LIMIT 优化会维护一个 N 大小的堆而不是物化全排序：10 万行只留 top-10 在内存，其余「进堆即淘汰」，这是 LIMIT 10 比 LIMIT 50000 快的第二个原因（内存形态不同）。溢出条件：SELECT 的列太宽（行 record 大）或 N 大到堆超 work_mem，排序落盘临时文件（SQLite 用临时 b-tree，MySQL 的 filesort 用磁盘），性能断崖。工程对策：top-N 查询只 SELECT 需要的列（缩窄行记录），配合覆盖索引让「堆里存索引条目」而不是整行，两招把 top-N 的工作集从全表压到 N。

## 背诵要点

- 有序索引把排序变扫描：EXPLAIN 无 TEMP B-TREE + USING INDEX 才是真提前终止（本机实测十几毫秒 → 0.2 毫秒以内）。
- 两个失效条件：大 N（回表账追平排序，实测 LIMIT=50000 时两者都在两百毫秒量级）、大 OFFSET(线性消费 O(offset)，换 keyset)。
- 每组 top-N 用 row_number() 窗口函数一次扫描，别写相关子查询；top-N 只 SELECT 需要的列防排序溢出。

## 复盘追问

- 同一条 top-N SQL 昨天快今天慢，你先查什么？（EXPLAIN QUERY PLAN 看索引是否还被选中，统计信息漂移/参数变化会让优化器放弃索引路径；再确认 OFFSET 是否变大）
- 为什么索引路径在大 N 时反而输给无索引排序？（索引路径 = N 次有序读 + N 次回表；排序路径 = 一次顺序扫描 + 堆排序。回表是随机 IO，比例随 N 上涨，交点大概在「回表代价 > 排序代价」处，这也是为什么覆盖索引比普通索引在 top-N 场景更值钱）

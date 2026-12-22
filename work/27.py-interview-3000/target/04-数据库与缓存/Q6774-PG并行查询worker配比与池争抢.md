---
title: "[Q6774] worker 配比拉满反而更慢：PG 并行查询与全局池的争抢账"
date: 2026-11-24
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6774 · worker 配比拉满反而更慢：PG 并行查询与全局池的争抢账

> 难度：★★★★☆（P6） | 标签：PostgreSQL、并行查询、max_parallel_workers、Gather、容量规划

基线：Python 3.12；建模并行扫描的 setup 成本、收益递减与全局 worker 池争抢，逐点扫描找最优 per_gather 配比，全标准库实跑。

**问**：`max_parallel_workers_per_gather` 拉满到 8，报表查询却没快多少，高峰期反而更慢。并行查询的代价模型里有哪些隐藏成本？worker 池是共享的吗，多个并行查询同时跑时怎么分？per_gather 应该配多大？

**答**：
- **结论**：并行查询不是免费分身，三笔隐藏成本：① **setup 成本**：Gather 节点要 fork worker、初始化上下文、汇总结果，小表上这笔比扫描本身还贵，所以有 `min_parallel_table_scan_size` 门槛先挡；② **收益递减**：worker 不是线性加速，leader 合并子结果、进程间通信都有开销，4 worker 的实际加速常见只有 2-3 倍；③ **池争抢**：`max_parallel_workers` 是全局池，`per_gather` 只是单查询的**申请上限**：并发 4 条都申请 8 个而池子只有 8 个时，平均每条只摊得到 2 个；PG 并不做平均分配，Gather 启动时有多少拿多少，先到的占满、后到的拿不到 worker 只能 leader 单干，planner 的代价估算（按申请数算）与实际执行（按实得数算）脱节，计划质量双双劣化。最优 per_gather 通常远小于核数：**用全局池除以预期并发来配**，宁可单查询少拿一点，也别让并发争抢。
- **取舍**：① 报表高峰与 OLTP 并存的库：per_gather=2~4、max_parallel_workers=核数的 50%-75%（留核给 OLTP 连接），避免报表把 CPU 吃光拖垮点查；② leader 是否参与扫描（`parallel_leader_participation`）：参与提高小并行度下的利用率，不参与降低 leader 成为瓶颈的概率，扫描代价大、worker 少时倾向参与；③ 并行只覆盖部分算子（seq scan、join、agg），计划里非并行段仍是串行瓶颈，看 EXPLAIN 先找 Gather 覆盖率（Q6638 EXPLAIN-ANALYZE 工具链）；④ 并行写不是并行：INSERT/UPDATE 大批量的瓶颈在锁与 WAL，别指望加 worker。
- **实战**：① 先量并发画像：高峰同时有几条并行查询，再定 per_gather(全局池/并发)；② 大促前的报表压测把 per_gather 各档跑一遍取拐点，别按文档默认值上生产；③ 监控 `pg_stat_activity` 里并行 worker 的实际占用 vs 配置上限，发现长期满池就是争抢信号；④ 会话级覆盖（`SET max_parallel_workers_per_gather`）给特定报表用小并行度，避免一刀切。

```python
"""Q6774 PG 并行查询 worker 配比: setup 成本+收益递减+并发争抢, 逐点找拐点。"""
SERIAL_COST = 100.0          # 全表扫描串行代价
SETUP_COST = 12.0            # Gather 节点启动/回传固定代价
TOTAL_WORKERS = 8            # max_parallel_workers 全局池
CONCURRENT_QUERIES = 4       # 同时在跑的并行查询数


def plan_cost(per_gather: int, concurrent: int) -> float:
    """单查询代价: setup + 扫描分摊 + 收益递减(通信合并开销)."""
    got = max(1, min(per_gather, max(1, TOTAL_WORKERS // concurrent)))  # 争抢折损
    scan = SERIAL_COST / got
    diminishing = SERIAL_COST * 0.04 * (got - 1)   # leader 合并/通信开销
    return SETUP_COST + scan + diminishing


if __name__ == "__main__":
    print("并发 4 条查询, 单查询配置 per_gather 的实际代价:")
    best_pg, best_cost = None, float("inf")
    for pg in range(1, 9):
        c = plan_cost(pg, CONCURRENT_QUERIES)
        print(f"  per_gather={pg}: worker 实得 {max(1, min(pg, TOTAL_WORKERS // CONCURRENT_QUERIES))}, "
              f"代价 {c:.1f}")
        if c < best_cost:
            best_pg, best_cost = pg, c
    serial = SERIAL_COST                     # 串行计划没有 Gather, 也就没有 setup 成本
    print(f"\n最优 per_gather={best_pg} (代价 {best_cost:.1f}) vs 串行 {serial:.1f}")
    ok = best_pg == 2 and best_cost < serial
    print(f"校验: per_gather 超过 池/并发 之后没有收益 -> {'通过' if ok else '异常'}")
    print("结论：并发一多, 单查询能用的 worker 被 池/并发 截断(模型取平均, 真实是先到先得);")
    print("      per_gather 别拉满, 留余量给并发; 小表 setup 占大头, min_parallel 尺寸门槛先挡")
```

**追问**：1) 为什么 planner 的代价估算会与实际执行的 worker 数脱节？这会带来什么连锁问题？

→ 解析：planner 做 EXPLAIN 时按「申请数」（per_gather）估扫描分摊，实际执行时 worker 从全局池**尽力分配**：池子被别的查询占用时实得数更少，执行时间比估算长。连锁问题：① 估算的并行计划可能输给估算的串行计划（真实执行时并行实际更快/更慢都可能与估算相反），造成计划选择整体偏移；② 长期「实得 < 申请」会让某报表的执行时间方差变大（取决于它跑的时候有没有邻居），呈现为不可解释的延时抖动；③ 监控上 EXPLAIN 里 workers_planned 与 workers_launched 的差值就是争抢的直接证据。治理：per_gather 按并发画像收着配，让「申请≈实得」成为常态，估算与执行重新对齐。

2) 并行 seq scan 的页是怎么分给 worker 的？为什么并行扫描反而可能让缓存命中率变差？

→ 解析：并行扫描用**动态块分配**：worker 轮流认领一小块数据页，领完再领下一块，块的大小随扫描进度逐步放大，谁扫完谁再领，不按范围预先切分（避免数据倾斜的 worker 拖尾）。缓存视角的问题：① 多个 worker 并发读不同区段，同一页被 leader 侧的后续算子再次需要时可能已被逐出，并行度放大了工作集瞬时大小，buffer pool 命中率下降；② 并行扫描倾向于整表顺序读，绕过缓存直接走大 IO，这是设计使然（它假设数据量大到缓存放不下）。所以「并行查询变慢」的排查要分两层：CPU 维度看争抢（本卡模型），IO 维度看 buffer 命中与 read 时延（Q6707 pg_stat_io 归因）。两者叠加时先降并行度再扩内存，争抢是配置错误，缓存是负载本性。

## 背诵要点
- 并行查询三笔隐藏成本：setup 成本（Gather fork worker/初始化/汇总，小表上比扫描贵，`min_parallel_table_scan_size` 门槛先挡）
- 池子被占满时平均每条只摊到 总池/并发 个（启动时有多少拿多少，不平均分配），planner 按「申请数」估代价而执行按「实得数」，两者脱节造成计划选择偏移与延时方差（EXPLAIN 里 workers_planned 与 workers_launched 的差值是争抢直接证据）。
- per_gather 用全局池除以预期并发来配别拉满；报表与 OLTP 并存时 per_gather=2~4、max_parallel_workers=核数 50%-75%（留核给 OLTP）

## 复盘追问
- 为什么 planner 的代价估算会与实际执行的 worker 数脱节？（提示：planner 按申请数估算、执行时从全局池尽力分配；治理是让「申请≈实得」成为常态）
- 并行 seq scan 的页怎么分给 worker？为什么并行扫描可能让缓存命中率变差？（提示：动态块分配防倾斜拖尾；多 worker 并发读放大工作集瞬时大小、整表顺序读绕过缓存走大 IO，排查分 CPU 争抢与 IO 两层）

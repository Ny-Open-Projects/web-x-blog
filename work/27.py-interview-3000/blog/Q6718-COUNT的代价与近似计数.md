---
title: "[Q6718] COUNT(*) 的代价与近似计数"
date: 2026-11-23
categories: [Python数据库与缓存]
tags: [Python面试, 面试题, 27]
type: 面试题
---

### Q6718 · COUNT(*) 的代价与近似计数

> 难度：★★★★☆（P6） | 标签：COUNT、索引扫描、采样估算、容量账

基线：Python 3.12；MySQL 8.0 / PostgreSQL 15 概念对照；纯 Python 演示采样估计误差。

**问**：后台列表页要显示「共 238 万条」，运营大屏每隔 10 秒刷新一次总数。直接 `SELECT COUNT(*)` 在千万级表上要 4 秒，加缓存又总是旧值。为什么 InnoDB 的 `COUNT(*)` 不能像 MyISAM 那样 O(1)？近似计数能用在什么场景、误差怎么控？

**答**：
- **结论**：InnoDB 支持 MVCC，不同事务看到的行数不同，**没有一个全局准确的当前行数**可以常数时间返回；`COUNT(*)` 只能扫一个最小的二级索引逐行计数（不回表，但仍要扫全部索引记录）。MyISAM 没有 MVCC，表级元数据直接存行数，所以 O(1)。PostgreSQL 同理，`COUNT(*)` 要全表/全索引扫描，`reltuples` 只是统计估算值。
- **取舍**：精确计数 = 全扫，成本随数据量线性增长；近似计数（采样、统计信息、HyperLogLog/计数表）误差可控但结果会跳。列表页显示「约 238 万」完全可接受；财务对账、分页总页数（影响能不能翻到）必须精确或改用游标分页。缓存计数要接受 TTL 内的旧值。
- **实战**：① 分页改用 keyset/游标，绕开 `COUNT(*)` 和深翻页；② 大屏用统计表/增量计数（写时 +1、删时 -1）并定期对账；③ 需要估算时按页采样（`TABLESAMPLE`/随机主键区间）并给出置信区间；④ 给 `COUNT(*)` 加超时与降级，别让它拖垮连接池。

```python
import random


def estimate_by_sample(n_pages: int, sample_pages: int, rows_per_page: int) -> int:
    """按页采样估算总行数：页数已知（relpages/表统计），只对页内行数做采样。
    示意：假设页内行数围绕均值小幅波动。"""
    rng = random.Random(7)
    total_sampled = 0
    for _ in range(sample_pages):
        total_sampled += max(1, int(rng.gauss(rows_per_page, rows_per_page * 0.05)))
    return int(total_sampled / sample_pages * n_pages)


if __name__ == "__main__":
    true_rows, n_pages, rows_per_page = 23_800_000, 23_800, 1000   # 真值只用来算误差
    for sample_pages in (10, 100, 1000):
        est = estimate_by_sample(n_pages, sample_pages, rows_per_page)
        print(f"采样 {sample_pages:>4} 页 -> 估计 {est:,} 相对误差 {abs(est - true_rows) / true_rows:.2%}")
    print("结论：采样页数越多误差越小；展示场景可用，对账场景必须精确")
```

**追问**：1) 为什么 `COUNT(1)`、`COUNT(*)`、`COUNT(id)` 在 InnoDB 里性能差不多，但语义有差别？
→ 解析：`COUNT(*)` 和 `COUNT(1)` 都统计行数，优化器选最小的二级索引扫描；`COUNT(id)` 统计 `id` 非 NULL 的行数，若 `id` 是主键也等价，但若列可空则语义不同（不统计 NULL）。性能差异主要来自选哪个索引，不来自括号里写什么。

2) 用 Redis 计数器维护总数，删除时减一，为什么会越用越不准？
→ 解析：写入成功但 Redis 更新失败、事务回滚、批量导入绕过应用层、重复消费等都会让计数漂移；Redis 不是事实源。必须定期用数据库精确值校正（对账 job），并把计数当成「可接受的近似」而不是真相。

## 背诵要点
- InnoDB 支持 MVCC，不同事务看到的行数不同，没有一个全局准确的当前行数可以常数时间返回；COUNT(*) 只能扫一个最小的二级索引逐行计数（不回表但仍要扫全部索引记录）；MyISAM 没有 MVCC 表级元数据直接存行数所以 O(1)；PG 同理，reltuples 只是统计估算值。
- 取舍：精确计数 = 全扫成本随数据量线性增长；近似计数（采样、统计信息、HyperLogLog/计数表）误差可控但结果会跳；列表页显示「约 238 万」完全可接受，财务对账、分页总页数（影响能不能翻到）必须精确或改用游标分页；缓存计数要接受 TTL 内的旧值。
- 实战：分页改用 keyset/游标绕开 COUNT(*) 和深翻页；大屏用统计表/增量计数（写时 +1、删时 -1）并定期对账（Redis 计数器不是事实源，写入成功但更新失败、回滚、批量导入绕过应用层都会让计数漂移）；需要估算时按页采样（TABLESAMPLE）并给出置信区间；给 COUNT(*) 加超时与降级。

## 复盘追问
- 为什么 COUNT(1)、COUNT(*)、COUNT(id) 在 InnoDB 里性能差不多，但语义有差别？（提示：COUNT(*) 和 COUNT(1) 都统计行数，优化器选最小的二级索引扫描；COUNT(id) 统计非 NULL 的行数，主键等价但可空列语义不同；性能差异来自选哪个索引，不来自括号里写什么）
- 用 Redis 计数器维护总数，删除时减一，为什么会越用越不准？（提示：写入成功但 Redis 更新失败、事务回滚、批量导入绕过应用层、重复消费都会让计数漂移；Redis 不是事实源，必须定期用数据库精确值校正对账）

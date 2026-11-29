---
disableNunjucks: true
title: "PostgreSQL 执行计划基础解读：成本、统计信息与阅读顺序"
date: 2026-11-25 10:14:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 执行计划基础解读：成本、统计信息与阅读顺序

SQL 是声明式语言：你只说「要什么」，从不说「怎么做」，怎么执行的决策权在优化器手里，而它给出的答案就是执行计划。读懂执行计划是 SQL 优化的起点：哪里在顺序扫描、哪一步排序落了盘、优化器的行数估算错得多离谱，答案全都在里面。这里拆解执行计划的树形结构与阅读顺序、PG 的成本模型与两个最该调的参数、行数估算背后的直方图与 MCV，以及一个众所周知的估算缺陷（列相关）的标准解法 CREATE STATISTICS。全部输出在 PostgreSQL 16 容器实测。

## 一、树形结构：从左往右、自下而上

执行计划是一棵树：**最底层的算子先执行，其输出作为上层算子的输入**；同级节点按从左往右的顺序处理。看一个实测的三层计划（10 万行 users 表，按城市聚合计数再排序）：

```text
Limit  (cost=2137.53..2137.54 rows=5) (actual time=27.661..27.663 rows=5 loops=1)
  Buffers: shared hit=640
  ->  Sort  (cost=2137.53..2137.58 rows=20) (actual time=27.658..27.660 rows=5 loops=1)
        Sort Key: (count(*)) DESC
        Sort Method: top-N heapsort  Memory: 25kB
        ->  HashAggregate  (cost=2137.00..2137.20 rows=20) (actual time=27.625..27.628 rows=20 loops=1)
              Group Key: city
              Batches: 1  Memory Usage: 24kB
              ->  Seq Scan on users  (cost=0.00..1637.00 rows=100000) (actual time=0.007..7.405 rows=100000 loops=1)
                    Buffers: shared hit=637
```

自下而上读：Seq Scan 顺序扫描 users（7.4ms）→ 输出交给 HashAggregate 按城市聚合 → 再交给 Sort 排序 → 最后 Limit 截取 5 行。每层都有一组数字：`cost=0.00..1637.00` 是**预估**（启动成本..总成本），`actual time=0.007..7.405` 是 **EXPLAIN ANALYZE 的实际值**，`rows=100000` 预估行数对比 `actual rows`，`width` 是平均行宽。注意 Execution Time（27.7ms）略大于各节点 actual time 之和：EXPLAIN ANALYZE 要逐行计数计时，统计本身有开销，两者差距不大就属正常。

## 二、成本模型：优化器凭什么选路

同一个 SQL 有多条执行路径（顺序扫描、索引扫描、各种连接顺序与算法），优化器选成本最低的那条，就像出差选交通方式。成本由一组参数算出，实测默认值：

```text
 seq_page_cost         | 1      ← 顺序读一个页的基准成本
 random_page_cost      | 4      ← 随机读一个页 = 4 倍顺序读
 cpu_tuple_cost        | 0.01   ← 处理一行的 CPU 成本
 cpu_operator_cost     | 0.0025 ← 处理一个操作符（如 WHERE 判断）的成本
 cpu_index_tuple_cost  | 0.005
 parallel_setup_cost   | 1000
 parallel_tuple_cost   | 0.1
```

单位无所谓（相对基准值），**比值才有意义**：4 倍的差距是按机械硬盘设定的。数据落在 SSD/NVMe 上时随机读与顺序读差距缩小，生产上最常调的就是 `random_page_cost`：SSD 建议降到 1.5~2.0，高端 NVMe 可以到 1.1~1.2。这个参数直接决定优化器「敢不敢走索引」，调错它会让全库的索引形同虚设。

## 三、rows 是怎么算出来的：直方图与 MCV

优化器估算行数靠统计信息（定时 ANALYZE/autoanalyze 收集）。看实测：一张 1 万行的表，id 为 1~10000，`EXPLAIN SELECT * FROM t100 WHERE id < 250` 给出 **rows=249**。拆开算：pg_stats 的 `histogram_bounds` 把值域切成等频桶，实测前几个桶边界是 `{1,100,200,300,...}`；250 落在第 3 个桶（200~300）内，选择率 = 该桶内占比 (250-200)/(300-200) 加上前两个整桶，再乘以 `reltuples`（pg_class 里实测为 10000），约 249 行。等值条件则查 `most_common_vals`/`most_common_freqs`：category_id=42 的 MCV 频率实测 0.0112，估算 = 0.0112 × 100000 ≈ **1007 行**，实际 1000 行，几乎精确。

所以 ANALYZE 不是可选项：统计信息过期，选择率就失真。排查慢 SQL 时先看 `pg_stat_all_tables` 的 `last_analyze` / `last_autoanalyze` 两个字段，太久没收集，先 ANALYZE 再谈优化。

## 四、列相关性的坑：CREATE STATISTICS

PG 有个众所周知的估算缺陷：多列谓词组合时，**默认假设列之间相互独立，把各列选择率直接相乘**。实测一张强相关表（place_name 与 community_name 一一对应，各 100 个值）：

```text
-- 创建扩展统计之前
Seq Scan on places (cost=0.00..2041.00 rows=10) (actual rows=1000)
                        ↑ 预估 10 行，实际 1000 行，低估 100 倍

CREATE STATISTICS st_places (dependencies) ON place_name, community_name FROM places;
ANALYZE places;

-- 之后
Seq Scan on places (cost=0.00..2041.00 rows=990) (actual rows=1000)
                        ↑ 990 对 1000，基本准确
```

0.01 × 0.01 = 0.0001 的选择率错得离谱，而 Extended Statistics 告诉优化器「这两列有依赖关系，别乘了」。CREATE STATISTICS 支持三种类型：dependencies（列间函数依赖）、ndistinct（组合去重数）、mcv（组合高频值），PG14 起还支持表达式统计。多列 GROUP BY、多列 WHERE 的表值得手动创建。

## 五、同级节点与嵌套循环

同级阅读的典型是 Nested Loop：计划树中**上方的子节点是 outer（驱动侧），下方的是 inner（被驱动侧）**：外层每吐出一行，就拿它的连接键去内层探查一次。实测单行驱动的连接：

```text
Nested Loop  (cost=0.58..16.62 rows=1)
  ->  Index Scan using users_pkey on users u     ← outer：先取到 1 行
        Index Cond: (id = 42)
  ->  Index Only Scan using idx_t100 on t100 t   ← inner：拿 42 去探查
        Index Cond: (id = 42)
```

外层只有 1 行时 Nested Loop 完胜；外层一旦变成几万行，优化器会自动换 Hash Join/Merge Join。看到 Nested Loop 就要心里有数：它的总成本 ≈ 外层行数 × 内层单次探查成本，外层行数估错（第三节的问题）会让它灾难性放大。

把树形结构与嵌套循环放在一起，执行计划的树形执行模型如下：

```mermaid
flowchart TB
    subgraph T1["一、树形结构：从左往右、自下而上"]
        direction TB
        LIM["Limit：截取 5 行"] --> SRT["Sort：Sort Key count(*) DESC"]
        SRT --> AGG["HashAggregate：Group Key city"]
        AGG --> SCN["Seq Scan on users：顺序扫描 users 表"]
        SCN -.- RD["阅读顺序：最底层的算子先执行，其输出作为上层算子的输入"]
    end
    subgraph T2["五、同级节点与嵌套循环"]
        direction TB
        NL["Nested Loop：外层每吐出一行，就拿它的连接键去内层探查一次"] -->|"上方子节点：outer 驱动侧"| OUT["Index Scan using users_pkey on users：先取到 1 行"]
        NL -->|"下方子节点：inner 被驱动侧"| INN["Index Only Scan using idx_t100 on t100：拿 42 去探查"]
    end
```

## 六、Buffers：内存与落盘的信号灯

`EXPLAIN (ANALYZE, BUFFERS)` 会给出每个节点的 IO 明细，三种类型要分清：**shared** 是常规共享缓冲区的命中/读取；**local** 是临时表；**temp** 是排序、哈希等算子的落盘临时文件，注意 temp 不是临时表！把 work_mem 压到 64kB 再排序 10 万行，实测：

```text
Sort Method: external merge  Disk: 3368kB
Buffers: shared hit=637, temp read=1246 written=1362
Execution Time: 133.001 ms
```

`external merge Disk` 与 `temp read/written` 同时出现，就是「内存不够、排序落盘」的实锤（对比内存排序的 27.7ms，落盘后 133ms）。调大 work_mem、或检查是否有过度排序的写法，方向就明确了。

## 七、可视化：让几百行的计划一目了然

真实业务的长 SQL 执行计划动辄两三百行，肉眼读容易漏。三款在线 PEV（Plan Visualizer）工具是标配：**explain.dalibo.com**、**explain.depesz.com** 与 Tensor。把 EXPLAIN (ANALYZE, BUFFERS) 的文本粘进去，自动生成树状图并标注：每个节点耗时占总时间的百分比（一眼定位吃掉 50% 的那一步）、Rows 被低估/高估的倍数（比如「under-estimated 370x」直接点出统计失真的节点）。它们不连库、只处理粘贴文本，无安全顾虑，是 SQL 优化的标准外挂。

## 小结

- 执行计划是树，自下而上读，底层算子的输出是上层算子的输入；actual time 与 Execution Time 有小幅差属正常（统计开销）；
- 成本模型参数里 random_page_cost（默认 4）最值得调：SSD 1.5~2.0、NVMe 1.1~1.2；
- 行数估算 = 选择率 × reltuples：范围条件查直方图桶（实测 rows=249），等值条件查 MCV 频率（实测 0.0112→1007 行）；先看 last_analyze 是否过期；
- 多列组合查询默认假设独立、选择率相乘，实测低估 100 倍；CREATE STATISTICS (dependencies) 后恢复到 990/1000；
- Nested Loop 的上方子节点是 outer、下方是 inner，外层行数估错会放大灾难；
- Buffers 三类：shared 常规、local 临时表、temp 算子落盘；external merge Disk + temp read/written 是 work_mem 不足的信号；
- 长计划交给 dalibo/depesz 可视化，按耗时百分比和行数低估倍数快速定位病灶。

执行计划读懂了，下一步就是拿着它去抓慢 SQL：怎么定位瓶颈、怎么利用监控视图，下一节讲性能瓶颈排查技巧。

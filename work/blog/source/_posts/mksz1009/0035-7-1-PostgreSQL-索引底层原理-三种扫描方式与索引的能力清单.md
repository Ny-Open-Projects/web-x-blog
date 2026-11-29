---
disableNunjucks: true
title: "PostgreSQL 索引底层原理：三种扫描方式与索引的能力清单"
date: 2026-11-25 10:08:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 索引底层原理：三种扫描方式与索引的能力清单

理解索引的底层运行原理，是后续创建索引、维护索引、基于索引做 SQL 优化的地基。这里回答四个问题：索引到底有什么用（远不止「查得快」）；PG 用哪三种方式扫描索引；为什么执行计划写了 Index Only Scan 却可能没有想象中那么快（一个 Heap Fetches 字段暴露真相）；以及怎么查「某种索引到底支持什么」（PG 9.6 之后答案变了）。所有实验与输出均在 PostgreSQL 16 容器中完成。

## 一、索引的三大作用

**第一，加速条件检索**：好比书籍目录，没有目录，翻一本厚书无异于大海捞针，有了目录就能直接导航到章节。**第二，加速排序与关联**：B-tree 索引本身有序，`ORDER BY` 可以直接按索引顺序吐出结果；嵌套循环连接（Nested Loop）中，被驱动表上若有索引，驱动表的每一行都能高效地「戳」进被驱动表。**第三，功能性作用**：唯一性。在 PG 里创建唯一约束，本质上就是后台建了一个唯一索引。

这里有个经典疑问：既然唯一约束就是唯一索引，为什么还分两个概念？答案在《The Internals of PostgreSQL》里一句话：**完整性约束定义了「绝对不能违反的属性」，索引只是保证该属性的机制之一**：理论上可以用其他机制实现唯一，约束是语义，索引是手段。

## 二、三种扫描方式

| 扫描方式 | 工作方式 | 适用场景 |
|---|---|---|
| Index Scan | 按键值从索引找到 ctid（行指针），再回表取数据——逐行离散访问，随机 IO | 精确命中少量行 |
| Bitmap Scan | 每个索引先在内存中生成"哪些块可能含目标行"的位图，多索引位图可 AND/OR 组合；把要访问的块号排序后一次性回表——顺序 IO | 单索引选择性差、多条件组合 |
| Index Only Scan | 查询所需列全部在索引里，理想情况下完全不回表 | 覆盖查询所需的所有列 |

Bitmap Scan 的威力在「组合」：单列索引 `id` 和单列索引 `name`，查询 `WHERE id = 42 AND name = 'name42'` 时，优化器把两个索引的位图做 AND。实测计划（100 万行表）：

```text
Bitmap Heap Scan on bt
  Recheck Cond: ((name = 'name42'::text) AND (id = 42))
  ->  BitmapAnd
        ->  Bitmap Index Scan on idx_bt_name
        ->  Bitmap Index Scan on idx_bt_id
```

两个单列索引各自筛出 1 万行，AND 之后只剩百余行，既避免了建复合索引的存储成本，又把随机 IO 变成了按块号排序后的顺序 IO。

把三种扫描方式的流程画在一起对照：

```mermaid
flowchart TD
    R["三种扫描方式"] --> IS["Index Scan"]
    R --> BS["Bitmap Scan"]
    R --> IOS["Index Only Scan"]

    IS --> IS1["按键值从索引找到 ctid（行指针）"]
    IS1 --> IS2["再回表取数据：逐行离散访问，随机 IO"]
    IS2 --> IS3["适用：精确命中少量行"]

    BS --> BS1["每个索引先在内存生成位图：哪些块可能含目标行"]
    BS1 --> BS2["多索引位图可 AND/OR 组合"]
    BS2 --> BS3["把要访问的块号排序后一次性回表：顺序 IO"]
    BS3 --> BS4["适用：单索引选择性差、多条件组合"]
    BS2 -.-> BSN["实测：两个单列索引各自筛出 1 万行，AND 之后只剩百余行"]

    IOS --> IO1["查询所需列全部在索引里，理想情况下完全不回表"]
    IO1 --> IO2["扫到某个块前先查 Visibility Map：该块全可见才敢不回表"]
    IO2 --> IO3["VM 只由 VACUUM 更新"]
    IO3 --> IO4["真假看 Heap Fetches：为 0 才是真·索引扫描，否则实际还在回表"]
```

## 三、Index Only Scan 的真相：Heap Fetches 说了算

堆表行上没有「已提交/已删除」的可见性信息，索引里也没有，其中可能还躺着已被删除的垃圾条目。PG 的解决方案是 Visibility Map（可见性映射，VM 文件）：它以块为单位记录「整个块所有行对所有事务可见」。Index Only Scan 扫到某个块前先查 VM：该块全可见才敢不回表。而 **VM 只由 VACUUM 更新**：这就埋下了后面实测里最重要的坑。

实测一条链（10 万行表，`CREATE INDEX ON ios(id)`）：

```text
-- 1. 刚建完索引直接查：计划显示 Index Only Scan，但——
Heap Fetches: 101            ← 实际回表 101 次，假的 IOS

-- 2. VACUUM ios 之后再查：
Heap Fetches: 0              ← 真正的 Index Only Scan

-- 3. UPDATE 这批行之后再查：
Heap Fetches: 202           ← VM 被清掉，退化为普通 Index Scan

-- 4. VACUUM FULL ios 之后再查：
relallvisible = 0            ← 坑来了：VACUUM FULL 不更新 VM！
Heap Fetches: 101            ← IOS 名存实亡

-- 5. 补一次手动 VACUUM ios：
relallvisible = 834
Heap Fetches: 0              ← 恢复真·IOS
```

结论：执行计划写 Index Only Scan 不代表没回表，判断依据是 `Heap Fetches`：**为 0 才是真·索引扫描**。尤其 VACUUM FULL 之后（它重写数据文件但不动 VM），必须手动补一次 VACUUM，否则覆盖查询的性能会悄悄退化。这类问题在业务更新频繁的表上尤其常见：全可见块的比例决定了 IOS 的真实收益。

## 四、索引的属性：能力清单怎么查

每种索引访问方法（AM）有固有能力边界。注意 PG 9.6 之后 `pg_am` 里的属性列已移除，改用属性函数查询。实测各 AM 的能力矩阵：

```sql
SELECT amname, pg_indexam_has_property(oid, 'can_order')     AS can_order,
       pg_indexam_has_property(oid, 'can_unique')    AS can_unique,
       pg_indexam_has_property(oid, 'can_multi_col') AS can_multi_col,
       pg_indexam_has_property(oid, 'can_exclude')   AS can_exclude
FROM pg_am ORDER BY amname;
```

```text
 amname | can_order | can_unique | can_multi_col | can_exclude
--------+-----------+------------+---------------+-------------
 brin   | f         | f          | t             | f
 btree  | t         | t          | t             | t
 gin    | f         | f          | t             | f
 gist   | f         | f          | t             | t
 hash   | f         | f          | f             | t
 spgist | f         | f          | f             | t
```

一眼定位：**只有 B-tree 能排序（can_order）、能支撑唯一约束与主键（can_unique）**；复合索引（can_multi_col）不止 B-tree 有，GIN/GiST/BRIN 也支持：复合索引一次扫描即可同时过滤多个条件，而两个单列索引要各扫一遍再组合；排除约束（can_exclude）由 B-tree、GiST、hash、SP-GiST 支持。

索引级与列级属性同理。B-tree 索引的索引级属性实测：`clusterable / index_scan / bitmap_scan / backward_scan` 全为 true，所以 B-tree 既能聚簇、又支持正反两个方向的扫描（`ORDER BY id DESC LIMIT 1` 直接走反向索引扫描）。列级属性（以 `CREATE INDEX ON tn(val)` 为例）：

```text
 asc t | desc f | nulls_first f | nulls_last t | orderable t
 | distance_orderable f | search_array t | search_nulls t
```

`asc/desc` 与 `nulls_first/nulls_last` 对应建索引时的显式指定；`distance_orderable`（按距离排序，如「附近的人」）是 GiST 的领地；`search_nulls = t` 回答了另一个高频问题：**PG 的 NULL 可以建索引**，`WHERE val IS NULL` 真的会走索引（10 行小表上优化器可能选顺序扫描，1 万行表上实测走了 Bitmap Index Scan，`Index Cond: (val IS NULL)`），这与 Oracle 的 NULL 不入索引完全不同。

## 五、CLUSTER：让堆表临时「聚簇」起来

PG 是堆表：数据行在磁盘上的物理顺序与任何键无关，插入顺序就是存储顺序。而 MySQL InnoDB 是索引聚簇表，数据本身就按主键存放。PG 提供了 CLUSTER 命令，按某个索引把整表物理重写。实测（ctid 即行指针，反映物理位置）：

```text
-- 插入顺序 5,1,3,2,8：物理上杂乱
 id | ctid
  5 | (0,1)
  1 | (0,2)
  3 | (0,3)
  2 | (0,4)
  8 | (0,5)

CLUSTER tc USING idx_tc_id;    -- 按索引重写整表

 id | ctid
  1 | (0,1)
  2 | (0,2)
  3 | (0,3)
  5 | (0,4)
  8 | (0,5)     ← 物理顺序 = 索引顺序
```

物理相邻带来的好处是范围查询的 IO 大减：`WHERE id BETWEEN a AND b` 原本要散落多个块，聚簇后可能一两个块就取完。两个限制要牢记：**只对存量数据生效**（之后的插入又开始乱序），且**是一次性操作**（重写整表、需要 ACCESS EXCLUSIVE 锁），所以它适合数据相对静态、范围查询为主的表。

## 小结

- 索引三大作用：加速检索、加速排序与嵌套循环关联、实现唯一性；约束是属性，索引是实现属性的一种机制；
- 三种扫描：Index Scan 逐行随机回表；Bitmap Scan 组合多索引位图、块号排序后顺序回表；Index Only Scan 理想情况下零回表；
- Index Only Scan 的真假看 `Heap Fetches`：实测从 101（假）→ 0（真）→ 202（退化）的完整变化；VM 只由 VACUUM 更新，VACUUM FULL 后 relallvisible 归零，必须手动补 VACUUM；
- 能力查询用 `pg_indexam_has_property / pg_index_has_property / pg_index_column_has_property`：can_order/can_unique 仅 B-tree；NULL 在 PG 中可入索引且 `IS NULL` 可走索引；
- CLUSTER 按索引物理重排堆表（实测 ctid 重排），适合静态数据上的范围查询，但只作用于存量且是一次性操作。

能力清单拿到了，下一步就是「怎么用」：哪些列该建索引、什么顺序建复合索引、什么场景该用什么索引类型，下一节讲索引优化策略。

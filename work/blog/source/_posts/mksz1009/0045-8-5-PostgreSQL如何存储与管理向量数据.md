---
disableNunjucks: true
title: "PostgreSQL如何存储与管理向量数据？"
date: 2026-11-29 22:00:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL如何存储与管理向量数据？

上一节把 pgvector 装进了库，`CREATE EXTENSION` 一句就交付了 vector 类型。但这个类型落到磁盘上到底长什么样？为什么官方文档写死了「vector 类型建索引最多 2000 维」？这些问题的答案不在 pgvector 自己身上，而在 PostgreSQL 的数据页与 TOAST 机制里。这一节从二进制结构拆到 8KB 页的极限，再给出两条实战优化路线：PLAIN 存储与并行度调整。文中所有 SQL 均在 PostgreSQL 16 + pgvector 0.8.7（Docker 镜像 pgvector/pgvector:pg16）中实测，输出原样保留。

## 一、vector 类型：加了元信息的定长浮点数组

建向量表和建普通表没有任何区别，只是列类型写成 `vector(维度)`：

```sql
CREATE EXTENSION vector;

CREATE TABLE test_vector (id int, name vector(1000));
```

vector 的本质是**定长的浮点数组**：插入时会做维度校验，就像 varchar(10) 插入第 11 个字符会报错一样。实测一下这个校验：

```sql
INSERT INTO test_vector VALUES (1, '[1,2,3]');
```

```text
ERROR:  expected 1000 dimensions, not 3
```

声明了 1000 维，插 3 个数直接被拒。它与传统 `float4[]` 数组的差别在于：vector 针对向量场景做了专门优化，自带距离运算符（`<->`、`<=>` 等）与相似度索引（HNSW、IVFFlat），面向的就是相似性检索；而普通数组没有任何向量语义。既然是表上的普通列，PG 的底座能力也都能用上去：NOT NULL 约束、CHECK 校验、分区表裁剪、与全文检索列并存的混合查询，这让 pgvector 能「寄生」在一个足够成熟的数据库上，而不是另起炉灶。

## 二、varlena：vector 在磁盘上的二进制结构

vector 之所以能变长存储，靠的是 PG 里变长类型的通用格式 **varlena**：所有变长数据都带一个头部，头部的标记位决定这段数据是 1 字节头还是 4 字节头、是否压缩、是否是指针。pgvector 的 vector 类型在源码里就定义成一个 varlena 结构，四个字段依次是：

| 字段 | 大小 | 含义 |
|---|---|---|
| vl_len_（varlena 头） | 4 字节 | 变长头，含标记位与总长度 |
| dim | 2 字节 | 向量维度 |
| unused | 2 字节 | 预留字段，尚未使用 |
| x[] | 4 字节 × 维度 | C 语言 float 数组，逐个存放浮点分量 |

用 `pg_column_size` 可以直接量出每个向量占用的字节数，实测与结构完全吻合：

```sql
SELECT pg_column_size('[1,2]'::vector)      AS bytes_2dim,
       pg_column_size('[1,2,3,4]'::vector)  AS bytes_4dim,
       pg_column_size(('[' || string_agg('1.0', ',') || ']')::vector) AS bytes_1000dim
FROM generate_series(1, 1000);
```

```text
 bytes_2dim | bytes_4dim | bytes_1000dim
         16 |         24 |          4008
```

账很好算：2 维向量 = 4（头）+ 2（dim）+ 2（unused）+ 2×4（数据）= 16 字节；4 维是 24 字节；1000 维是 4008 字节。维度越高，线性涨的 4 字节/维就是主要开销，这也是后面一切故事的根源。

## 三、8KB 数据页装不下时，TOAST 出场

PG 默认数据页是 8KB（编译期可用 `--with-blocksize` 调整，最大 32KB），但官方文档里有一句关键的话：**index pages are not resizable**，索引页永远是 8KB。vector 的每个分量占 4 字节，1536 维约 6KB 还能塞进一个数据页；3072 维就是 12KB 起步，一个页装不下一行，怎么办？

PG 的答案是 **TOAST**（The Oversized-Attribute Storage Technique，超长属性存储技术）：超长的变长值被切片存进一张与主表关联的隐藏表（toast 表），主表行里只留一个指针。实测一张 3000 维的表：

```sql
CREATE TABLE t_toast_demo (id int, emb vector(3000));
INSERT INTO t_toast_demo
SELECT 1, ('[' || string_agg(round(random()::numeric,3)::text, ',') || ']')::vector
FROM generate_series(1,3000);

SELECT c.reltoastrelid::regclass AS toast_table
FROM pg_class c WHERE c.oid = 't_toast_demo'::regclass;

SELECT pg_column_size(emb) AS emb_stored, pg_column_size(t_toast_demo) AS whole_row
FROM t_toast_demo;
```

```text
        toast_table
---------------------------
 pg_toast.pg_toast_57332

 emb_stored | whole_row
------------+-----------
      12004 |     12036
```

```sql
SELECT count(*) AS chunk_rows, sum(octet_length(chunk_data)) AS payload_bytes
FROM pg_toast.pg_toast_57332;
```

```text
 chunk_rows | payload_bytes
------------+---------------
          7 |         12004
```

3000 维向量的数据体 12004 字节被切成 7 个切片存进 toast 表（6 个 1996 字节 + 1 个 28 字节），主表行里只剩一个约 26 字节的指针。放大到规模就能看出主表有多「瘦」：各插 2 万行，128 维的表数据内联在堆里占 12MB；1536 维的表堆上只占 1024KB（全是指针），另外 158MB 全躺在 toast 表里。

```mermaid
flowchart LR
    A["客户端 INSERT 一条 3000 维向量"] --> B{"行大小 > 约 2KB ?"}
    B -- "否，可内联" --> C["数据直接存进主表数据页"]
    B -- "是，页装不下" --> D["主表行只留指针"]
    D --> E["数据切片 1996B/片 存入 pg_toast 隐藏表"]
    E --> F["SELECT 时按指针读回并拼装"]
```

图里这条「放不下就切片外置」的路径，就是 vector 存储的日常。

## 四、四种 TOAST 策略，vector 默认是 external

TOAST 对每个变长类型有四种策略，查 `pg_type.typstorage` 就能看到 vector 用的是哪一种：

| 策略 | 行为 |
|---|---|
| plain | 不压缩、不行外，数据固定内联在主表 |
| extended | 允许压缩，压不下再行外（text、varchar 的默认） |
| external | 允许行外但不压缩，切片原样外置 |
| main | 尽量内联与压缩，实在放不下才行外 |

```sql
SELECT typname, typstorage FROM pg_type WHERE typname = 'vector';
```

```text
 typname | typstorage
---------+------------
 vector  | e
```

`e` 就是 external。pgvector 0.6 之前用的是 extended（先压缩再行外），0.6 起改为 external 不做压缩，因为压缩后的浮点数在解压时反而拖慢相似度计算。放到具体表上看得更清楚，同一个表里三种列三种策略：

```sql
CREATE TABLE t_storage (id int, info text, emb vector(4));
SELECT a.attname, a.attstorage,
       CASE a.attstorage WHEN 'p' THEN 'plain' WHEN 'e' THEN 'external'
                         WHEN 'x' THEN 'extended' WHEN 'm' THEN 'main' END AS storage_desc
FROM pg_attribute a
WHERE a.attrelid = 't_storage'::regclass AND a.attnum > 0 AND NOT a.attisdropped;
```

```text
 attname | attstorage | storage_desc
---------+------------+--------------
 id      | p          | plain
 info    | x          | extended
 emb     | e          | external
```

int 的 id 永远 4 字节，plain；text 的 info 可压缩，extended；vector 的 emb 专用于检索，external。

## 五、TOAST 的两面性：省了空间，拖了检索

TOAST 不是免费的午餐，它对向量场景有两条硬伤。

**第一条硬伤：索引页 8KB，用不了 TOAST。** 索引条目必须完整内联在索引页里，而行外数据进不了索引页。pgvector 的 HNSW 与 IVFFlat 索引因此写死了维度上限，实测一张 3000 维的表：

```sql
CREATE INDEX ON t_3000 USING hnsw (emb vector_cosine_ops);
CREATE INDEX ON t_3000 USING ivfflat (emb vector_cosine_ops);
```

```text
ERROR:  column cannot have more than 2000 dimensions for hnsw index
ERROR:  column cannot have more than 2000 dimensions for ivfflat index
```

2000 维 × 4 字节 ≈ 8KB，恰好是索引页能容纳的极限。而 0.7 版本引入的 halfvec 用 2 字节半精度存分量，索引维度上限就翻倍到 4000，实测 4000 维的 halfvec 表建 HNSW 索引成功：

```sql
CREATE TABLE t_half (id int, emb halfvec(4000));
CREATE INDEX ON t_half USING hnsw (emb halfvec_cosine_ops);
```

这就是官方文档「vector up to 2,000 dimensions，halfvec up to 4,000 dimensions」的出处。

**第二条硬伤：优化器对 toast 数据知之甚少。** 优化器估算并行度看的是主表的堆大小，1536 维的表堆上只有一地指针，优化器就会得出「这表很小，不用并行」的结论，而真实的扫描要拖着 158MB 的 toast 数据。实测同一行数下两张表的计划：

```text
  relname | heap_size | toast_extra
  t128    | 12 MB     | 40 kB
  t1536t  | 1024 kB   | 158 MB

EXPLAIN SELECT count(*) FROM t128;
Finalize Aggregate
  ->  Gather
        Workers Planned: 1          ← 128 维：内联数据，正常规划并行

EXPLAIN SELECT count(*) FROM t1536t;
Aggregate
  ->  Seq Scan on t1536t            ← 1536 维：堆太小，连并行都不给
```

查询向量维度越高，扫描的数据量越大，恰恰越需要并行 worker 去分摊 IO；计划却反着来。处方是显式降低并行门槛：

```sql
SET min_parallel_table_scan_size = 1;
SET max_parallel_workers_per_gather = 16;
EXPLAIN SELECT count(*) FROM t1536t;
```

```text
Finalize Aggregate
  ->  Gather
        Workers Planned: 5
```

同样的表，并行 worker 从 0 提到 5。本质上就是用资源换时间：维度越大越要主动把并行度抬上去。

## 六、实战处方：PLAIN 存储

既然 TOAST 拖累检索，最佳实践之一就是让向量走 plain 存储，把数据拉回主表：

```sql
ALTER TABLE t_big ALTER COLUMN emb SET STORAGE PLAIN;
```

两个注意点。第一，PLAIN 意味着数据必须塞进数据页，所以向量维度不能超过 2000（约 8KB），这与索引上限是同一个约束的两面。第二，`SET STORAGE` 只改变此后写入的数据的落位方式，存量数据原样留在 toast 表里，需要 VACUUM FULL 或 CLUSTER 重写整表才能挪回来。实测全流程：

```sql
-- 改前：emb 的存储策略为 external，toast 表里有 150 行切片
ALTER TABLE t_plain_test ALTER COLUMN emb SET STORAGE PLAIN;
SELECT count(*) FROM pg_toast.pg_toast_xxx;   -- 改后切片仍为 150 行，没动

VACUUM FULL t_plain_test;
SELECT id, pg_column_size(t_plain_test) AS whole_row_size FROM t_plain_test ORDER BY id LIMIT 2;
```

```text
 id | whole_row_size
  1 |           4036
```

VACUUM FULL 之后 toast 表直接消失，1000 维向量（4008 字节）整行内联回堆上。改存储策略是一次带代价的重写操作，别在业务高峰干这件事。

## 七、管理技巧：站在 PG 的底座上

向量数据的日常管理，pgvector 几乎全部复用 PG 的既有能力，这里抛砖引玉列四个方向：

- **分区表冷热分离**：按时间或类别分区，把经常查询的热向量放到高速盘的分区，冷数据归档到慢盘，配合分区裁剪缩小每次检索的扫描范围；
- **结合文本与元数据过滤**：实际检索很少只算距离，通常还要 `WHERE category = 'phone'` 这类条件，这就牵出 pre-filter 与 post-filter 的取舍，下一节专门展开；
- **批量导入**：embedding 模型产出的大批量向量，用 COPY 或 pg_bulkload、pgloader 这类高性能工具灌库，比逐条 INSERT 高一个量级；
- **监控与维护**：增删改会让索引与堆膨胀，VACUUM、REINDEX 这套常规保养照常适用，HNSW/IVFFlat 索引还有各自的重建参数可调。

## 小结

- vector 类型 = varlena 头（4B）+ 维度（2B）+ 预留（2B）+ float4 数组，实测 2 维 16 字节、4 维 24 字节、1000 维 4008 字节，维度线性换字节；
- 插入时强制维度校验（`expected 1000 dimensions, not 3`），数据页 8KB 是物理极限，索引页不可调大；
- 超过约 2KB 的向量被 TOAST 切片外置（实测 3000 维切成 7 片，堆上只留指针），pgvector 0.6+ 默认策略 external（不压缩）；
- TOAST 两条硬伤：索引用不了行外数据，导致 vector 建索引上限 2000 维（halfvec 4000 维）；优化器只看堆上指针低估数据量，并行度规划偏少（实测 0 对 5 个 worker）；
- 处方：`SET STORAGE PLAIN` 把 ≤2000 维向量拉回主表（需 VACUUM FULL 重写存量），配合 `min_parallel_table_scan_size` 与 `max_parallel_workers_per_gather` 抬高并行度；
- 更大维度就交给量化路线：halfvec、二进制量化等在 0.7+ 版本登场，后续章节展开。

存得下之后，下一步是查得动：pgvector 提供的距离运算符与索引体系，以及带过滤条件的向量检索会遇到什么坑，是接下来两节的主线。

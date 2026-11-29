---
disableNunjucks: true
title: "使用pgvector进行基本向量操作与查询实践"
date: 2026-11-29 22:02:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# 使用pgvector进行基本向量操作与查询实践

装好 pgvector 之前，PG 里其实已经有两条路能摸到「向量」的边：原生数组类型和 cube 扩展。这一节先走一遍这两条原生路线，看清它们各自的极限，再进入 pgvector 的距离运算符家族，最后正面拆解向量检索独有的一个经典矛盾：pre-filter 与 post-filter，以及 pgvector 0.8.0 给出的解法「迭代索引扫描」。所有 SQL 均在 PostgreSQL 16 + pgvector 0.8.7 容器实测，报错与输出原样保留。

## 一、原生路线一：数组，自由但没有向量语义

PG 的数组类型（`int4[]`、`float4[]` 等）天生就能装「一串数」，元素类型任选，维度基本不受限（只受行大小与 TOAST 物理限制约束）。存一个「特征数组」毫无障碍：

```sql
CREATE TABLE t_arr (id int, tags text[], nums float4[]);
INSERT INTO t_arr VALUES (1, '{a,b,c}', '{1,2,3}');
INSERT INTO t_arr VALUES (2, '{b,d}',   '{4,5,6}');

SELECT id, nums, nums @> ARRAY[2.0::float4] AS contains_2 FROM t_arr ORDER BY id;
```

```text
 id |  nums  | contains_2
  1 | {1,2,3} | t
  2 | {4,5,6} | f
```

数组的看家本领是包含判断（`@>`）、元素访问这类操作，`where 2 = any(nums)` 就能查出第一行。但它是「语义的门外汉」：想按相似度排序？直接对数组用 pgvector 的距离运算符，数据库当场拒绝：

```sql
SELECT id, nums <-> '[3,3,3]'::vector FROM t_arr;
```

```text
ERROR:  operator does not exist: real[] <-> vector
HINT:  No operator matches the given name and argument types. You might need to add explicit type casts.
```

没有距离函数，也没有针对相似度的索引，实战里做相似度排序只能写函数加全表扫描。比如自己补一个 L2（欧氏距离）函数：

```sql
CREATE OR REPLACE FUNCTION l2_dist(a float4[], b float4[]) RETURNS float4 AS $$
SELECT sqrt(sum((a[i] - b[i])^2)) FROM generate_subscripts(a,1) AS i;
$$ LANGUAGE sql IMMUTABLE;

SELECT id, nums, round(l2_dist(nums, ARRAY[3,3,3]::float4[])::numeric, 3) AS l2
FROM t_arr ORDER BY l2;
```

```text
 id |  nums  |  l2
  1 | {1,2,3} | 2.236
  2 | {4,5,6} | 3.742
```

函数一写，数组勉强能「算」相似度了，但每查一次都是全表逐行算距离，规模一大就慢得无法接受。数组的定位很清楚：维度自由、类型自由，适合存储与简单比较，不适合语义检索。

## 二、原生路线二：cube，有 KNN 但只有 100 维

cube 是 contrib 里的另一个扩展，用双精度 float8 存向量，并且内置了度量函数与 **KNN GiST 索引**：建上 GiST 索引后，`ORDER BY c <-> 查询向量` 就能按精确最近邻排序返回结果。

```sql
CREATE EXTENSION cube;
CREATE TABLE t_cube (id int, c cube);
INSERT INTO t_cube VALUES (1, '(1,2,3)'), (2, '(5,5,5)'), (3, '(9,9,9)');
CREATE INDEX t_cube_gist ON t_cube USING gist (c);

SELECT id, c, round((c <-> '(6,6,6)'::cube)::numeric, 2) AS dist
FROM t_cube ORDER BY c <-> '(6,6,6)'::cube LIMIT 2;
```

```text
 id |     c     | dist
  2 | (5, 5, 5) | 1.73
  3 | (9, 9, 9) | 5.20
```

离 (6,6,6) 最近的 (5,5,5) 排第一，精确最近邻检索开箱即用。代价是维度的硬上限，实测插一个 101 维的 cube：

```text
ERROR:  invalid input syntax for cube
DETAIL:  A cube cannot have more than 100 dimensions.
```

100 维的上限是写死的。而当下主流嵌入模型的输出是 768、1536、3072 维（如 OpenAI text-embedding 系列），没有谁会为了用 cube 把向量截到 100 维。所以 cube 只适合维度较低、追求精确 KNN 的中小规模场景；AI 场景的向量检索，它力不从心。

## 三、pgvector 的距离家族：把相似度变成一个运算符

pgvector 的思路与关系型数据库一脉相承：把「判断两个向量是否相似」变成一个数学问题，再把数学问题做成运算符。查询写法与 `select * from t where id = 99` 没有本质区别，只是等值比较换成了距离比较加排序：

```sql
CREATE TABLE items (id bigserial PRIMARY KEY, embedding vector(3));
INSERT INTO items (embedding) VALUES
 ('[1,1,1]'), ('[2,2,2]'), ('[3,1,2]'), ('[7,7,7]'), ('[0.5,0.5,0.5]'), ('[10,0,0]');

SELECT * FROM items ORDER BY embedding <=> '[3,1,2]' LIMIT 3;
```

```text
 id | embedding
  3 | [3,1,2]
  4 | [7,7,7]
  1 | [1,1,1]
```

自己就是自己，距离 0 排第一，其余按余弦距离递增。这就是最基础的 KNN 暴力检索：逐行算距离、排序、取前 K。pgvector 提供的运算符家族如下（实测直接查系统目录）：

```sql
SELECT oprname, oprleft::regtype AS lefttype
FROM pg_operator
WHERE oprname IN ('<->','<#>','<=>','<+>','<~>','<%>')
  AND (oprleft::regtype::text LIKE '%vec%' OR oprleft::regtype::text = 'bit')
ORDER BY oprname, lefttype;
```

```text
 oprname |  lefttype
 <#>     | vector
 <#>     | halfvec
 <#>     | sparsevec
 <%>     | bit
 <+>     | vector
 <+>     | halfvec
 <+>     | sparsevec
 <->     | vector
 <->     | halfvec
 <->     | sparsevec
 <=>     | vector
 <=>     | halfvec
 <=>     | sparsevec
 <~>     | bit
```

| 运算符 | 含义 | 适用类型 | 方向 |
|---|---|---|---|
| `<->` | 欧氏距离 L2 | vector / halfvec / sparsevec | 越小越相似 |
| `<=>` | 余弦距离 | vector / halfvec / sparsevec | 越小越相似 |
| `<#>` | 负内积（点积） | vector / halfvec / sparsevec | 越大越相似 |
| `<+>` | 曼哈顿距离 L1 | vector / halfvec / sparsevec | 越小越相似 |
| `<~>` | 汉明距离 | bit | 越小越相似 |
| `<%>` | Jaccard 距离 | bit | 越小越相似 |

同两个向量，四种度量的实测值，能直观感受它们量的是什么：

```sql
SELECT '[1,2,3]'::vector <-> '[2,2,2]'::vector AS l2,
       '[1,2,3]'::vector <#> '[2,2,2]'::vector AS neg_inner,
       '[1,2,3]'::vector <=> '[2,2,2]'::vector AS cosine,
       '[1,2,3]'::vector <+> '[2,2,2]'::vector AS l1;
```

```text
       l2        | neg_inner |      cosine       | l1
 1.4142135623... |       -12 | 0.0741799002...   | 2
```

L2 算的是空间直线距离，余弦看两个向量方向的夹角（夹角越小值越小），内积衡量投影的重合程度，L1 则是逐坐标差的绝对值之和。选哪种度量，取决于业务语义与嵌入模型的推荐口径；换算尺子不影响写法，只影响那个运算符。

## 四、pre-filter 与 post-filter：向量检索的天然矛盾

真实业务里，向量检索几乎不会裸跑：商品检索要限品类与价格，知识库检索要限部门与权限。于是「过滤条件」和「相似度检索」谁先谁后，成了向量领域一个绕不开的问题。

```mermaid
flowchart TB
    subgraph pre ["pre-filter 预过滤"]
        A1["业务条件过滤（如 type=jack）"] --> A2["对过滤后的子集做相似度检索"]
        A2 --> A3["结果准确，但子集用不上向量索引，只能暴力扫"]
    end
    subgraph post ["post-filter 后过滤"]
        B1["先走向量索引取 Top-K 候选"] --> B2["再对候选应用业务条件过滤"]
        B2 --> B3["快，但目标可能不在 Top-K 里，结果残缺"]
    end
```

两条路各有一刀：预过滤准确但用不上索引，扩展性差；后过滤能吃索引红利，却可能把你要的数据挡在候选集外面。用一张 5000 行的表实测这个矛盾：

```sql
CREATE TABLE t_filter (id bigserial PRIMARY KEY, type text, emb vector(3));
-- 4990 行 type='common'，向量都靠近原点；10 行 type='jack'，向量在 (50~59,50,50) 远处
CREATE INDEX ON t_filter USING hnsw (emb vector_l2_ops);
```

优化器默认选择顺序扫描加过滤，这是精确的预过滤语义，10 行 jack 一条不少：

```text
QUERY PLAN
Limit
  ->  Sort
        Sort Key: ((emb <-> '[0,0,0]'::vector))
        ->  Seq Scan on t_filter
              Filter: (type = 'jack'::text)

-- 返回 10 行 jack，id 4991~5000，结果正确
```

而一旦查询真正走上 HNSW 索引（数据量更大时优化器的常见选择，这里用 `SET enable_seqscan = off` 复现），执行计划变成了「索引扫描 + 过滤」：

```text
QUERY PLAN
Limit
  ->  Index Scan using t_filter_emb_idx on t_filter
        Order By: (emb <-> '[0,0,0]'::vector)
        Filter: (type = 'jack'::text)

-- 返回 0 行
```

同样的 SQL，同样的数据，结果从 10 行变成 0 行。原因就是后过滤的软肋：HNSW 从离查询点最近的区域开始游走，jack 的向量都在远处，图遍历根本没走到那片区域，过滤完自然一场空。加一个条件反而查不到东西，这就是向量检索里最反直觉的一幕。

## 五、pgvector 0.8 的解法：迭代索引扫描

pgvector 0.8.0 引入的 **Iterative Index Scans**（迭代索引扫描）专门弥合这个矛盾：先用向量索引取一批候选，应用过滤条件；结果不够就继续从索引里取更多候选再过滤，循环往复，直到凑够 LIMIT 要求的行数或索引扫尽。

```sql
SET hnsw.iterative_scan = strict_order;
SELECT id, type FROM t_filter WHERE type = 'jack' ORDER BY emb <-> '[0,0,0]' LIMIT 10;
```

```text
 id  | type
 4991 | jack
 4992 | jack
 ...
 5000 | jack
(10 rows)
```

同一个走索引的计划，返回从 0 行变成完整的 10 行。两个取值有讲究：`strict_order` 严格保持距离排序语义（结果顺序与精确检索完全一致），`relaxed_order` 更宽松、召回更足但顺序可能微调。配套还有两个护栏参数：`hnsw.max_scan_tuples`（单次扫描最多访问多少元组，默认 20000）与 `hnsw.scan_mem_multiplier`（扫描可用内存相对 work_mem 的倍数），防止极端查询无限回溯。

回头看版本脉络会更清楚：0.4.x 时代 pgvector 只有暴力检索；0.5 加入 HNSW 与并行建索引；0.6 优化内存与并行构建、默认存储改为 external；0.7 带来 halfvec/sparsevec 量化与汉明等新距离；0.8 用迭代扫描补上过滤场景的最后一块短板。pgvector 正沿着「能用」走向「高效、可扩展、适合大规模 AI 应用」，而它始终只是 PG 上的一个插件。

## 小结

- 原生数组：类型维度自由、无距离运算符无相似度索引（实测 `real[] <-> vector` 直接报错），自写距离函数后也只能全表扫描，适合存储不适合检索；
- cube：自带 KNN GiST 精确最近邻，但 100 维硬上限（实测报错），主流 768/1536 维嵌入场景不适用；
- pgvector 用六个运算符（L2/余弦/内积/L1/汉明/Jaccard）把相似度变成 SQL 的一部分，`ORDER BY emb <=> q LIMIT k` 就是完整的 KNN 检索；
- pre-filter 准确但用不上向量索引，post-filter 吃索引红利却可能返回 0 行（实测复现）；
- pgvector 0.8 的迭代索引扫描以 strict_order/relaxed_order 两种模式补齐过滤场景，`max_scan_tuples` 与 `scan_mem_multiplier` 是它的护栏。

距离度量是尺子，索引才是加速器。下一节深入两类向量索引的内部：IVFFlat 怎么聚类，HNSW 怎么分层游走。

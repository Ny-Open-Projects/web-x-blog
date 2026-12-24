---
disableNunjucks: true
title: "PostgreSQL 索引入门：从 88 倍加速到六种索引姿势"
date: 2026-11-25 09:34:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 索引入门：从 88 倍加速到六种索引姿势

索引是关系数据库最核心的性能优化手段，就像书的目录，让你不用一页页翻就能定位内容。没有索引时数据库只能顺序扫描（把整表从头到尾逐行读一遍），表越大越慢；有了索引就能按目录直达。这一节用一张百万行的表实测索引的加速效果，再把主键、唯一、函数、多列、部分五种索引的边界行为全部跑一遍，最后讲清楚「什么时候该建、什么时候别建」。

## 一、实测：一百万行，从 26 毫秒到 0.3 毫秒

先造一张一百万行的表（用上一节的 generate_series 学以致用），打开计时：

```sql
\timing on
CREATE TABLE t1 (id int);
INSERT INTO t1 SELECT generate_series(1, 1000000);
SELECT * FROM t1 WHERE id = 999999;
```

无索引时真实耗时 26.481 ms，这就是顺序扫描：整表挨个找。建个索引再查：

```sql
CREATE INDEX myidx ON t1 (id);
SELECT * FROM t1 WHERE id = 999999;
```

```text
CREATE INDEX
   id
--------
 999999
Time: 0.299 ms
```

0.299 ms，**88 倍**的加速。数据量更大、查询更复杂时差距只会更大。索引里存的是什么？就是索引列的值加上这行数据的位置，PG 里有个特殊的位置标识叫 **ctid**（块号 + 块内偏移量）。打个比方：没有索引就像不知道客人住哪个房间，只能挨个敲门；有了索引，前台系统里「客人名字 → 房间号」直接给你答案，ctid 就是那个房间号。

## 二、主键索引与唯一索引：一字之差

主键自带索引。`CREATE TABLE t_pk (id int PRIMARY KEY);` 建表即建索引，且主键列不能为空、不能重复（实测插入 NULL 报 `violates not-null constraint`）。唯一索引只保证不重复，却允许 NULL：

```sql
CREATE TABLE t_uni (id int);
CREATE UNIQUE INDEX ON t_uni (id);   -- 不取名时自动命名为 表名_列名_idx
INSERT INTO t_uni VALUES (1);
INSERT INTO t_uni VALUES (1);        -- 第二次插入
INSERT INTO t_uni VALUES (NULL);
SELECT count(*) AS rows_total, count(id) AS rows_not_null FROM t_uni;
```

```text
ERROR:  duplicate key value violates unique constraint "t_uni_id_idx"
DETAIL:  Key (id)=(1) already exists.

 rows_total | rows_not_null
------------+---------------
          2 |             1
```

第二个 1 被唯一约束拒绝，而 NULL 插入成功，表里两行，count(id) 只数出 1。这就是主键索引与唯一索引的完整区别：前者非空 + 唯一，后者仅唯一。用 `\d 表名` 可以随时查看表上有哪些索引。

## 三、函数、多列、部分索引：按查询模式定制

PG 支持在表达式上建索引。查询写的是 `WHERE lower(info) = 'hello'` 时，info 列上的普通索引帮不上忙，要建函数索引：

```sql
CREATE INDEX ON t_fn (lower(info));
EXPLAIN (COSTS OFF) SELECT * FROM t_fn WHERE lower(info) = 'hello';
```

```text
                QUERY PLAN
------------------------------------------
 Bitmap Heap Scan on t_fn
   Recheck Cond: (lower(info) = 'hello'::text)
   ->  Bitmap Index Scan on t_fn_lower_idx
         Index Cond: (lower(info) = 'hello'::text)
```

执行计划里 Bitmap Index Scan 明确显示函数索引被用上了（十万行表实测）。多列索引则把多个列放进同一个索引 `CREATE INDEX ON t_fn (id, lower(info));`，上限 32 列，`WHERE id = ? AND lower(info) = ?` 这样的条件一次扫描同时过滤多个值。

部分索引只给「感兴趣的那部分数据」建目录：

```sql
CREATE INDEX ON t_part (id) WHERE id < 50000;
```

十万行的表只索引前五万，\d 里能看到 WHERE 子句。实测两种查询的待遇天差地别：`WHERE id = 49999` 走 Bitmap Index Scan（在索引范围内）；`WHERE id = 99999` 直接 Seq Scan（范围之外，索引根本不适用）。索引更小、维护更省，业务上只关心热数据的场景非常实用。

## 四、什么时候该建、什么时候别建

索引不是越多越好，它有两面性：占存储空间，且每次增删改都要同步维护索引，书的内容变了，目录也得更新。选型原则：

- **高选择性的列适合建**：唯一值多的列（身份证号、邮箱），用目录定位真正省事；
- **低选择性的列别建**：像性别这种只有两个值的列，查它反正要扫半张表，走索引反而多此一举，不如顺序扫；
- **经常出现在 WHERE、JOIN、ORDER BY 里的列**优先考虑；
- **查询模式稀疏**（只关心部分数据）用部分索引；**查询带函数**用函数索引；**多条件组合**用多列索引。

命名规则：CREATE INDEX 不指定名字时 PG 自动按「表名_列名_idx」命名；删除用 `DROP INDEX 索引名`。PG 里同一 schema 下索引名全局唯一，不需要像 MySQL 那样带表名限定。还有一个冷知识：PG 的标识符最长 **63 个字符**，超长自动截断（实测建超长表名时 NOTICE 原文：`identifier "..." will be truncated to "..."`），自动命名的索引名同样会被截断，两个长名字可能截成同一个名字，并发建索引时会互相竞争阻塞，开发规范里要避免超长命名。

## 五、CONCURRENTLY：建索引不阻塞业务

默认建索引期间不允许写入，写入操作会排队等建完，这对生产大表不可接受。PG 提供了并发建索引语法（实测可正常执行）：

```sql
CREATE INDEX CONCURRENTLY ON t_part (id);
```

代价是：创建速度更慢、需要两次以上的表扫描、失败时可能留下无效索引（需要额外清理）。总结成一句话：维护窗口内用普通 CREATE INDEX 求快，在线业务高峰用 CONCURRENTLY 求稳。

## 小结

- 索引 = 书的目录：百万行实测顺序扫描 26.481 ms → 索引扫描 0.299 ms，88 倍加速；索引存储「列值 + ctid 位置」。
- 主键索引非空且唯一，唯一索引仅唯一，实测唯一索引表能插 NULL（count(id) 少于 count(*)）。
- 函数索引让 lower(info) 类查询走索引（实测 Bitmap Index Scan）；多列索引上限 32 列、一次扫描过滤多条件；部分索引只覆盖 WHERE 圈定的范围，范围外查询实测退回 Seq Scan。
- 建索引看三件事：选择性（唯一值多才值得）、是否高频出现在 WHERE/JOIN/ORDER BY、维护开销，低选择性列建索引是负优化。
- 标识符 63 字符硬限制会截断自动命名的索引名，超长命名有并发竞争风险；CREATE INDEX 默认阻塞写入，生产在线建索引用 CONCURRENTLY。
- 索引的底层结构（B-tree）、扫描方式与优化策略，将在后面的索引专章展开。

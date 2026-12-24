---
disableNunjucks: true
title: "PostgreSQL 分区表使用"
date: 2026-11-29 22:36:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 分区表使用

单表膨胀到上亿行后，vacuum 清不动、旧数据删不完、查询扫得慢，是每张热门大表的宿命。分区表的解法是把一张大表拆成多个小表：父表负责对外，数据按规则散进子表，业务侧全程操作父表、无感知透明。这一章第一篇讲创建与路由：三种分区策略、多级分区、默认分区，以及分区表最大的性能红利：分区裁剪。全部 SQL 在 PostgreSQL 16.4 实例实测。

## 一、为什么需要分区表

```mermaid
flowchart TD
    P[sales_ts 父表] --> C1[sales_ts_202508]
    P --> C2[sales_ts_202509]
    P --> C3[sales_ts_202510]
    P --> C4[sales_ts_202511]
    P --> C5[sales_ts_202512]
```

拆完之后，读写仍然只对父表，INSERT 交给 PG 按规则路由，查询对父表下发、内部展开到子表。图里这张表按月拆了五个子表，好处立刻体现在三处。

第一，逻辑意义上的并行处理。vacuum 拿的是四级锁，同一对象上同一时间只能有一个清理进程，一亿行的大表 vacuum 只能单线程慢慢磨；拆成五个子表后，每个子表都可以有自己的 vacuum 进程，五个并行，清理效率成倍提升。

第二，批量加载与删除有了快捷方式。按月分区时，五月的数据不要了，以前的办法是 `DELETE FROM parent WHERE ts >= '5月1日' AND ts < '6月1日'`，逐行删、逐行留尸体；现在直接 DROP 那个子分区，或者 DETACH 挂到别处慢慢归档，瞬时完成。这在按时间滚动保留数据的场景（日志、流水、订单）是质变。

第三，就是分区裁剪（partition pruning）：查询带上分区键时，PG 直接排除无关分区。一年数据分十二个月，查十月一号就只扫十月的子表，一亿行变八九百万行，扫描量降一个数量级。前提是查询里带分区键，不带的话 PG 无从判断该排除谁，只能全扫，后面用执行计划实测这个差别。

## 二、三种分区策略

### 范围分区：最常用的按时间拆法

建父表时用 PARTITION BY 声明分区方法与字段，子表用 FOR VALUES 声明自己的范围：

```sql
CREATE TABLE sales_ts (id BIGSERIAL, ts TIMESTAMPTZ, amount NUMERIC(10,2))
PARTITION BY RANGE (ts);

CREATE TABLE sales_ts_202508 PARTITION OF sales_ts
FOR VALUES FROM ('2025-08-01 00:00:00+08') TO ('2025-09-01 00:00:00+08');
CREATE TABLE sales_ts_202509 PARTITION OF sales_ts
FOR VALUES FROM ('2025-09-01 00:00:00+08') TO ('2025-10-01 00:00:00+08');

INSERT INTO sales_ts (ts, amount) VALUES
('2025-08-15 12:00:00+08', 100.00),
('2025-09-01 08:00:00+08', 200.00);
```

范围是左闭右开：八月分区的上界正好是九月分区的下界。插入两行后查父表，用 tableoid 把隐藏的物理表列出来，路由结果一目了然：

```sql
SELECT tableoid::regclass AS in_partition, ts, amount FROM sales_ts ORDER BY id;
```

```text
  in_partition   |           ts           | amount
-----------------+------------------------+--------
 sales_ts_202508 | 2025-08-15 12:00:00+08 | 100.00
 sales_ts_202509 | 2025-09-01 08:00:00+08 | 200.00
```

八月那行落在 sales_ts_202508，九月那行落在 sales_ts_202509，业务 SQL 从头到尾只见过 sales_ts。`\d+ sales_ts` 会列出分区键与全部子表映射。除了 CREATE TABLE PARTITION OF 直接建，还有第二条路：先把一张结构一模一样的普通表准备好（含存量数据），再挂到分区树上来：

```sql
CREATE TABLE sales_ts_202510 (LIKE sales_ts INCLUDING ALL);
ALTER TABLE sales_ts ATTACH PARTITION sales_ts_202510
FOR VALUES FROM ('2025-10-01 00:00:00+08') TO ('2025-11-01 00:00:00+08');
```

ATTACH 之后插入十月数据，tableoid 显示落在 sales_ts_202510。LIKE INCLUDING ALL 把父表的约束、默认值全套复制过来，这是「新分区可以先准备好再上线」的姿势，维护章节会反复用到。

范围分区不必是时间，数字一样可以。实测一张指标表，0 到 51 与 51 到 101 各一个分区：

```sql
CREATE TABLE metrics_rng (id BIGSERIAL, value NUMERIC) PARTITION BY RANGE (value);
CREATE TABLE metrics_rng_low  PARTITION OF metrics_rng FOR VALUES FROM (0)  TO (51);
CREATE TABLE metrics_rng_high PARTITION OF metrics_rng FOR VALUES FROM (51) TO (101);
INSERT INTO metrics_rng (value) VALUES (30),(75),(99);
```

```text
  in_partition   | value
-----------------+-------
 metrics_rng_low |    30
 metrics_rng_high|    75
 metrics_rng_high|    99
```

### 列表分区：一个值一个分区

列表分区按离散值划分，比如按城市、按设备型号：

```sql
CREATE TABLE regions (id BIGINT, region TEXT) PARTITION BY LIST (region);
CREATE TABLE regions_london PARTITION OF regions FOR VALUES IN ('London');
CREATE TABLE regions_boston PARTITION OF regions FOR VALUES IN ('Boston');
```

如果来了一行不属于任何已定义值的数据，直接报错：

```text
ERROR:  no partition of relation "regions" found for row
DETAIL:  Partition key of the failing row contains (region) = (Tokyo).
```

想兜住这类数据，加一个默认分区：

```sql
CREATE TABLE regions_default PARTITION OF regions DEFAULT;
INSERT INTO regions VALUES (3,'Tokyo');
```

```text
  in_partition    | id | region
------------------+----+--------
 regions_london   |  1 | London
 regions_boston   |  2 | Boston
 regions_default  |  3 | Tokyo
```

默认分区像个垃圾桶，不满足任何规则的数据来者不拒。它让业务不因脏数据中断，但巡检一节说过它的代价：时间久了默认分区越积越大，后期拆分维护很麻烦，要靠定期翻检而不是放任自流。

### 哈希分区：先算哈希再落位

哈希分区把分区键先算一个哈希值，再按 MODULUS 与 REMAINDER 落到对应子表：

```sql
CREATE TABLE events_hash (id int NOT NULL, info text) PARTITION BY HASH (id);
CREATE TABLE events_hash_0 PARTITION OF events_hash FOR VALUES WITH (MODULUS 2, REMAINDER 0);
CREATE TABLE events_hash_1 PARTITION OF events_hash FOR VALUES WITH (MODULUS 2, REMAINDER 1);
INSERT INTO events_hash (id, info) VALUES (10,'x'),(11,'y'),(12,'z');
```

```text
      part       | id | info
-----------------+----+------
 events_hash_1   | 10 | x
 events_hash_1   | 11 | y
 events_hash_0   | 12 | z
```

注意一个容易误解的点：id 为 10 和 11 都进了 REMAINDER 1 的分区，12 进了 REMAINDER 0。哈希分区走的是 PG 内部的哈希函数，不是简单的 id 取模，数据散布是否均匀以实测为准。它适合没有明显业务含义、只求把数据摊匀的场景。

## 三、多级分区：子表还能再拆

分区可以嵌套：先按设备列表分区，device 为 A 的子表再按月份做范围分区：

```sql
CREATE TABLE devices (id int, device text, ts timestamptz) PARTITION BY LIST (device);
CREATE TABLE dev_a PARTITION OF devices FOR VALUES IN ('A')
    PARTITION BY RANGE (ts);
CREATE TABLE dev_a_202508 PARTITION OF dev_a
    FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');
CREATE TABLE dev_a_202509 PARTITION OF dev_a
    FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
INSERT INTO devices VALUES (1,'A','2025-08-05 10:00'),(2,'A','2025-09-12 10:00');
```

```text
 in_partition  | id | device |           ts
---------------+----+--------+------------------------
 dev_a_202508  |  1 | A      | 2025-08-05 10:00:00+08
 dev_a_202509  |  2 | A      | 2025-09-12 10:00:00+08
```

两行数据穿过两级规则，最终落在叶子分区。数据量也随层级指数收缩：按设备拆完每片一千万行，再按月拆每片只剩一百万。层级每深一层，路由的规则就多一道，分区总数膨胀也更快，通常两级够用，再深就要掂量维护成本。

## 四、分区裁剪实测

裁剪是分区表性能故事的核心，EXPLAIN 一对比就清楚。带分区键的查询：

```sql
EXPLAIN (COSTS OFF)
SELECT count(*) FROM sales_ts
WHERE ts >= '2025-09-01 00:00:00+08' AND ts < '2025-10-01 00:00:00+08';
```

```text
              QUERY PLAN
--------------------------------------
 Aggregate
   ->  Seq Scan on sales_ts_202509 sales_ts
         Filter: ((ts >= ...) AND (ts < ...))
```

计划里只有 sales_ts_202509 一个节点，其余月份的分区根本没进执行计划，这就是裁剪。把条件换成非分区键的 amount > 100：

```text
              QUERY PLAN
--------------------------------------
 Aggregate
   ->  Append
         ->  Seq Scan on sales_ts_202508 sales_ts_1
         ->  Seq Scan on sales_ts_202509 sales_ts_2
```

Append 节点把每个子分区都列了一遍，全量扫描。同一个表、两种条件，执行计划的形状完全不同。分区表的查询规范由此而来：能带分区键就一定带上分区键。

## 五、声明式分区与表继承

上面这整套 PARTITION BY 语法叫声明式分区，PG 10 才引入。更早的年代靠表继承加约束加触发器：父表下挂继承子表，每插入一行由触发器或路由约束判断该去哪个子表。它今天基本淘汰了，理由在对比里：声明式分区要求子表与父表的列完全一致，而表继承允许子表添加额外列，灵活，但结构漂移容易埋雷；表继承的路由逻辑全靠手写触发器，多一份复杂度就多一个失效点，trigger 挂了数据直接无处可去。PG 现在没有 Oracle 那种 interval 分区（来一行新时间自动建分区），需要自动建分区就得靠函数加触发器模拟，或者直接上第 14 章末尾要介绍的分区管理插件。结论没有悬念：新场景一律用声明式分区，好维护、性能够优，继承式只在极个别遗留场景还有出场机会。

## 小结

- 分区表把大表拆成子表，业务对父表操作全程透明；三大收益：vacuum 按四级锁并行清理、批量数据用 DROP/DETACH 子表瞬时卸载、分区裁剪按分区键缩小扫描面；
- 范围分区（时间或数字，左闭右开）最常用；列表分区按离散值拆，未定义值报 `no partition of relation found for row`，默认分区当垃圾桶兜底但会越积越大；哈希分区用内部哈希函数散布数据，实测 10、11、12 的落位与直觉取模并不一致；
- 子表还能再分区（列表套范围），数据量随层级指数收缩，通常两级即止；
- 新分区可以 LIKE INCLUDING ALL 准备好再 ATTACH 上树；裁剪实测：带分区键的计划只剩目标子表，不带就 Append 全扫，查询必须带上分区键；
- 声明式分区（PG 10+）是唯一推荐：子表列必须与父表一致，继承式分区的触发器路由复杂度与失效点太多，历史场景才考虑。

创建只是开始，分区表真正的好戏在维护：拆分区、卸分区、搬数据，下一节专门讲。

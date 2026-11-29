---
disableNunjucks: true
title: "PostgreSQL 分区表最佳实践"
date: 2026-11-29 22:40:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 分区表最佳实践

分区表是把双刃剑：用对了性能与维护双赢，用错了负担比大表还重。这一节把使用规范逐条落地，并用 EXPLAIN、pg_locks、pg_relation_filenode 这些工具给每条结论取证。环境 PostgreSQL 16.4，文中另有明确标注的历史版本行为。

## 一、裁剪是唯一的红利入口

分区表的性能故事只有一个主角：分区裁剪。查询必须带上分区键，不带的话，数据量还是那么多，要扫的表却从一个变成几十个，不但没赚反而亏了。两张执行计划对比一目了然：

```text
不带分区键（amount > 10）           带常量分区键（ts = '2025-08-15'）
Aggregate                          Seq Scan on sales_ts2_202508
  -> Append                          Filter: (ts = ...)
     -> Seq Scan on sales_ts2_202508
     -> Seq Scan on sales_ts2_202509
```

左边 Append 把两个分区都扫了一遍，右边只剩一个目标分区。十月的数据千万行、八月的数据一千万行，裁剪生效意味着扫描量直接砍半；分区越多、裁剪越准，差距越大。

## 二、指定了分区键也可能裁剪不了：小心函数的稳定性

典型陷阱是谓词里放函数。函数按稳定性分三级：immutable 相同入参永远返回相同结果；stable 在同一个事务内结果恒定（比如 now()）；volatile 每次调用都可能不同（比如 clock_timestamp()、random()）。目录表里查属性一目了然：

```sql
SELECT proname, provolatile FROM pg_proc
WHERE proname IN ('now','clock_timestamp','random','upper');
```

```text
     proname     | provolatile
-----------------+-------------
 now             | s
 clock_timestamp | v
 random          | v
 upper           | i
```

裁剪能力随稳定性递减，实测同一张按月分区的表（当前月与下月各一个分区），三种写法三种命运：

```text
常量：ts < '2026-11-20'
  Seq Scan on sales_ts2_202611                    ← 计划期裁剪，12 月分区直接不在计划里

now()：ts < now()                                  ← stable，执行期启动裁剪
  Append
    Subplans Removed: 1                            ← 下月分区在执行启动时被剔除
    -> Seq Scan on sales_ts2_202611

clock_timestamp()：ts < clock_timestamp()          ← volatile，完全不裁剪
  Append
    -> Seq Scan on sales_ts2_202611 (actual rows=1)
    -> Seq Scan on sales_ts2_202612 (actual rows=0)   ← 扫了个寂寞
```

volatile 函数让裁剪彻底失效，明明白白多扫一个空分区。规范由此而来：分区键的谓词里不要出现 volatile 函数；now() 这类 stable 函数可以用，但要知道它只能在执行启动阶段裁剪，无法提前进计划。这个知识还能防另一个坑：建函数索引时表达式里的函数必须是 IMMUTABLE，实测 `CREATE INDEX ... ON t_fn ((name || now()::text))` 直接报错：

```text
ERROR:  functions in index expression must be marked IMMUTABLE
```

## 三、没有全局索引：唯一约束必须包含分区键

Oracle 有全局索引，PG 没有。分区表上的唯一约束（主键是唯一约束的一种）只能建在各分区内部做校验，因此它必须把分区键包进来，否则跨分区的唯一性根本无从保障：

```sql
CREATE TABLE sales_u (id int, ts timestamptz, PRIMARY KEY (id))
    PARTITION BY RANGE (ts);
```

```text
ERROR:  unique constraint on partitioned table must include all partitioning columns
DETAIL:  PRIMARY KEY constraint on table "sales_u" lacks column "ts"
         which is part of the partition key.
```

合法写法是联合主键 `PRIMARY KEY (id, ts)`，建表成功。但要清楚它的语义变化：id 与 ts 组合唯一，id 单独的唯一性不再被约束——业务上如果要求 id 全局唯一，就得另想办法（全局唯一序列、应用层保证或去掉分区）。这是从 Oracle 迁移过来最容易踩的设计差异。

## 四、版本红线：PG 12 以前别碰原生分区

原生分区的时间线要刻在心里：PG 10 正式引入，PG 11 补齐哈希分区与分区键 UPDATE 行移动等功能，PG 12 在性能上才算真正可用。德哥的测评数据很直观：PG 11 的分区表压测 TPS 只有 1.1 万左右，PG 12 提升了 20 多倍。根源在计划器：12 以前生成执行计划时要把所有分区都处理一遍并加锁，哪怕只查单一分区也要锁全部子表，直接后果是内存占用高、计划慢、TPS 下滑。PG 12 起计划期裁剪落地，只碰目标分区。所以老版本上要么别用原生分区，要么升级再谈，这是硬红线。

## 五、锁数量的天花板

分区数量与查询方式还会撞上另一堵墙：锁。不裁剪的查询要对每个子分区上锁，分区表之间的复杂 JOIN（上一节的 enable_partitionwise_join 就是典型）会让锁数量成几何级上涨。而表级锁总量有硬上限，约等于 max_connections 乘以 max_locks_per_transaction，超限直接报 out of shared memory。分区几十上百个的库，这条 ceiling 不提前算好，高峰期随时可能翻车。

## 六、设计规范四条

第一，数据要均匀分布，防木桶效应。木桶装多少水取决于最短那块板，查询耗时取决于最慢的那个分区。严格均匀很难，时序场景可以变通：历史数据按年分区、最近数据按月分区；如果业务查询总是局限在最近六个月，就确保这六个月的分区体量接近，别让某个月特别肥拖慢所有查询。

第二，分区键裁剪常态化，让每条面向分区表的查询都带上分区键，这一条贯穿全篇。

第三，糟糕的分区方法比没有分区更糟。一百条数据拆十个分区，每个子表一两条，锁、内存、计划开销、维护成本全部乘上去，收益为零。拆之前先回答「裁剪能带来什么」。

第四，控制分区数量。分区数增加，性能单调衰减；在 Greenplum 这类 MPP 环境里更要警惕，AOCO 列存表每一列是一个文件，再叠一层分区，文件数量爆炸式增长。多级分区同理，没有必要就别用；辩证的一面是，如果每一级查询都能带上各自的分区键，多级分区依然是合理选择，上一节的设备加月份就是好例子。

## 七、两个真实案例

案例一：不同用户，执行计划不一样。同一句 SQL，超级用户与业务用户生成的计划竟然不同，排查到底层发现是行数预估的代码会检查用户对子表的查询权限，没有权限就生成一个奇怪的选择率。防御姿势是分区子表也授 SELECT 给业务角色。在 PG 16.4 上复测：只给业务用户父表权限，其执行计划与超级用户完全一致（同为 Bitmap Heap Scan 打到同一个分区），这个老缺陷已修复；但运维 PG 11 一类老版本时，这条仍是必查项。

案例二：表结构变更的水分比想象大。实测先把结论钉死。其一，分区键列的类型根本不允许修改：

```text
ERROR:  cannot alter column "note" because it is part of the partition key
        of relation "p_var"
```

其二，varchar(10) 扩到 varchar(20) 属于纯元数据变更，普通表与分区表（非分区键列）都零重写，用 pg_relation_filenode 验证：表与索引的 filenode 前后纹丝不动。其三，int 改 bigint 是物理变更，必须重写：普通表的 filenode 实测变化，分区表在父表上改，子表数据同样被重写，大表上就是一场事故级的长时间八级锁。其四，ALTER COLUMN TYPE 会把该列的统计信息清掉，实测 pg_stats 里该列从有到无，手动 ANALYZE 后才恢复；删除字段还会连带丢掉相关复合索引与多列统计。所以 DDL 变更前先分清「元数据变更」与「重写变更」，重写型操作避开业务高峰，变更后记得 ANALYZE。查询分区元数据也有现成函数可用，比如 pg_partitions_query 返回分区表详细信息、pg_get_partition_def 获取分区定义，排查结构时少写很多轮子 SQL。

## 小结

- 分区裁剪是分区表收益的唯一入口：查询必带分区键，否则扫描的表变多、反而更慢；
- 函数稳定性三级递减：常量计划期裁剪，stable 的 now() 执行期裁剪（Subplans Removed: 1），volatile 的 clock_timestamp() 完全不裁剪（空分区照扫）；分区键谓词禁 volatile 函数，函数索引只认 IMMUTABLE；
- PG 没有全局索引：分区表的唯一约束必须包含全部分区键列，联合键会放宽到「组合唯一」，从 Oracle 迁移要先对齐这个语义；
- 版本红线：PG 10 引入、11 补功能、12 才达标（TPS 提升 20 多倍），12 以前不要在生产用原生分区；
- 不裁剪与复杂 JOIN 会让锁数量几何级上涨，撞上 max_connections 乘 max_locks_per_transaction 的天花板就是 out of shared memory；
- 设计四条：数据均匀防木桶、裁剪常态化、糟糕分区比不分区更糟、控制分区数量（Greenplum 列存尤其小心）；
- 案例遗留：子表权限影响执行计划是老版本缺陷（PG 16 已复测不复现）；DDL 变更先分元数据变更与重写变更（pg_relation_filenode 取证），分区键列禁止 ALTER TYPE，改类型后列统计信息丢失要补 ANALYZE。

---
disableNunjucks: true
title: "PostgreSQL 慢查询定位与优化：采集、漏斗与批量传输"
date: 2026-11-25 10:18:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 慢查询定位与优化：采集、漏斗与批量传输

上一节解决了「哪条 SQL 慢」，这一节回答后续两问：**慢 SQL 怎么自动抓到**（日志三参数 + file_fdw 把日志变成可查询的表），以及**抓到之后按什么顺序优化**（一个漏斗：越往上投入越少收益越大，索引一击可达百倍；越往下越接近「大力出奇迹」）。所有实验均在 PostgreSQL 16 容器实测。

## 一、采集：三个日志参数与两个插件

日志参数的默认值都很克制（实测 `log_min_duration_statement = -1` 关闭、`log_duration = off`、`log_statement = none`），按需打开：

- **log_min_duration_statement**：执行超过阈值（毫秒）的语句连文记录。实测设为 20ms 后执行一条 150ms 的查询，日志里出现完整记录：

```text
2026-11-21 03:18:40.398 UTC [87] LOG:  duration: 150.734 ms  statement: SET log_min_duration_statement = '20ms'; SELECT pg_sleep(0.15);
```

- **log_duration**：记录**所有**语句的执行时长，但不记录 SQL 文本，只有 duration 数字，用于画耗时分布；
- **log_statement**：控制记录哪些语句，none/ddl/mod/all。别设 all，日志量与开销都大；`ddl` 实测只记 DDL：ALTER SYSTEM 设为 ddl 后，日志出现 `LOG: statement: CREATE TABLE lt_test (id int);`，而 INSERT 语句没有出现。

两个插件补齐「当时发生了什么」：**auto_explain**（shared_preload_libraries 预加载）把超阈值查询的执行计划自动写进日志，SQL 跑了五分钟时，当时的计划长什么样、后来是否突变，日志里全有档案；**pg_stat_statements** 给出语句级全景：调用次数、总/平均耗时、行数、缓冲区访问。基于它还能衍生指标：`calls / 时间增量` 就是 QPS；`total_exec_time / calls` 是平均耗时；`rows` 系列可衡量返回给应用端的流量，值得专门读一读配套的「衍生指标」文章。

抓到的日志还有两种消化方式：**pgBadger**（Perl 写的开源分析器）把日志生成图表化报告；**file_fdw** 更有趣，把日志文件直接映射成数据库里的外表，用 SQL 查日志。实测：

```sql
CREATE EXTENSION file_fdw;
CREATE SERVER log_srv FOREIGN DATA WRAPPER file_fdw;
CREATE FOREIGN TABLE log_ft (message text)
  SERVER log_srv
  OPTIONS (filename '/var/lib/postgresql/data/log/postgresql-2026-11-21_031808.log',
           format 'text', delimiter E'\t');

SELECT message FROM log_ft WHERE message LIKE '%LOG:%statement:%' LIMIT 2;
SELECT count(*) AS total_log_lines FROM log_ft;   -- 18
```

日志从此可以 WHERE、GROUP BY、JOIN，配合 csvlog 格式还能拆出时间戳、用户、耗时等独立列做真正的日志分析。

## 二、优化漏斗：越往上，投入越少、收益越大

优化前先立两条心法。其一，Donald Knuth 的名言：**Premature optimization is the root of all evil（过早优化是万恶之源）**：功能没成型就开始架构杂耍，就像看到养成游戏火了，立刻调集「百万并发经验」的架构师做读写分离、负载均衡、扩缩容方案，等游戏上线热度早凉了，只剩臃肿的安装包。其二，KISS 原则：Keep it simple/small/stupid。在这个前提下按漏斗自上而下：

```mermaid
flowchart TB
    A[第一层 加索引 投入最小 收益最大] --> B[第二层 SQL 改写]
    B --> C[第三层 建模 分区表]
    C --> D[第四层 利用资源 并行与向量化]
    D --> E[第五层 垂直与水平扩容 投入最大 边际收益最小]
```

漏斗的每一层都值得单独细说：

**第一层，索引**：付出最小、收益最大。实测一张 100 万行的表，`WHERE cat = 42` 无索引时走并行顺序扫描 42.6ms；建一个索引后变 10.8ms，而且数据量越大差距越大。该加的索引先加上，胜过一切调参。

**第二层，SQL 改写**：消除低效写法、减少不必要的排序与函数包裹（4-2、7-2 节的招式都在这一层）。

**第三层，建模**：改表结构、分区表。实测按月分区的 30 万行事件表，`WHERE ts < '2026-02-01'` 的计划**只出现 events_2026_01 一个分区**：二月、三月的分区被分区裁剪（partition pruning）直接排除，扫描量从三分之一降到零头。

**第四层，利用资源**。先榨干现有硬件：PG 9.6 起支持并行，涵盖并行顺序扫描、并行索引扫描、并行连接、并行聚合，实测 count 查询自动拉起 2 个 worker（`Gather → Workers Launched: 2 → Parallel Seq Scan`，参数 `max_parallel_workers_per_gather` 默认就是 2）。注意并行有代价：worker 间要建动态共享内存通信，**OLTP 场景不要全局调大并行**，留给跑批和 count 类大查询。再往外看是向量化执行引擎：传统 Oracle/MySQL/PG 都是火山模型，一次算一行，1000 行就循环 1000 次，CPU 利用率低；新一代 OLAP（ClickHouse、DuckDB、Doris）用列存 + 向量化，把一批数据装进 SIMD（Single Instruction Multiple Data，单指令多数据）寄存器，`A₀+B₀`、`A₁+B₁` 一条指令同时算四组，同等资源下大幅释放 CPU 能力。这也是 PG 生态里列存扩展（如 Hydra、pg_analytics）的方向。

**第五层，扩容**：投入最大、边际收益最小。垂直扩容（vertical scaling）：8C16G 升 16C32G、再升 64C256G，如今单机 1TB 内存、52 核鲲鹏都已常见；水平扩容（horizontal scaling）：PG 系的分布式方案 Greenplum、Citus、YugabyteDB，机器从一千台加到一万台。但节点越多，节点间通信成本、运维复杂度直线上升，这就是漏斗底层「投入越大、收益越小」的含义，放在最后考虑。

## 三、减少 CPU/内存访问与网络传输

漏斗中段的两个通用原则。**减少数据访问**：分区裁剪让查询只碰相关分区；嵌套循环连接给被驱动表（inner）建索引，外层每驱动一行就走索引探查而非全表扫；避免 `SELECT *`，它一次违反三条：多取列增加磁盘与网络 IO、让 Index Only Scan 失效（索引不含所需列，7-1 节）、还会把 TOAST 里的大字段拖出来（PG 的大值单独存放在 TOAST 表，SELECT * 等于把可能根本用不到的大文本也拉回来）。还有一条配套事实：PG 目前只有 TOAST 支持压缩，普通表没有压缩行为，压缩省空间但耗 CPU，是笔权衡账。

**减少网络传输**：批处理优先。JDBC 打开 `reWriteBatchedInserts` 后，三条 `INSERT INTO t VALUES(1)` 会被重写成一条多值 INSERT，三次往返变一次；大批量导入用 COPY，服务端客户端都支持。实测 10 万行：逐批 INSERT...SELECT 耗时 254.5ms，COPY 仅 **65.2ms**。查询侧同理，fetch size（单次往返返回的行数）从 10 行调到一万行能少 999 次交互，但也不是一味调大，要按网络吞吐与客户端内存权衡。连接层用连接池复用连接（PG 是进程模型，每连接一进程，新建开销不菲）。

## 小结

- 采集三板斧：log_min_duration_statement 连文抓慢 SQL（实测 150ms 查询入日志）、log_statement=ddl 只记 DDL（实测 CREATE TABLE 入日志而 INSERT 不入）、auto_explain 给慢查询自动留档执行计划；
- pg_stat_statements 是衍指标的富矿（QPS、平均耗时、返回流量），日志可用 pgBadger 出报告，或用 file_fdw 映射成外表直接 SQL 查询（实测 18 行日志可查）；
- 优化按漏斗走：索引（实测 42.6ms → 10.8ms）→ SQL 改写 → 建模分区（实测裁剪后只扫 1/3 分区中的 1 个）→ 并行与向量化 → 扩容（Greenplum/Citus/YugabyteDB）放最后；
- 心法先行：过早优化是万恶之源，KISS 优先；
- 传输层三招：拒绝 SELECT *（IO/IOS/TOAST 三输）、reWriteBatchedInserts 与 COPY 批量化（实测 COPY 快 4 倍）、fetch size 与连接池调优。

方法论有了闭环，接下来的章节转向 PG 的另一个战场：AI 时代。为什么说 PostgreSQL 是 AI 时代的首选数据库？下一章开篇即是答案。

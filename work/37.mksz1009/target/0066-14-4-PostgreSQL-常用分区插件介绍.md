---
disableNunjucks: true
title: "PostgreSQL 常用分区插件介绍"
date: 2026-11-29 22:42:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 常用分区插件介绍

原生分区管好了创建与路由，但两件工程活它不管：把存量亿级普通表无痛改成分区表，以及分区随时间自动滚动、过期自动归档。生态里为这两件事各备了专职插件。这一节盘点 pg_rewrite、pg_pathman、pg_partman 与 TimescaleDB 四件，顺带拆解两个与分区相关的经典故障：绑定变量计划缓存、63 字符截断。其中 TimescaleDB 与本机 PG 16.4 的部分为实测，三个分区管理插件来自 GitHub，本机未收录，行为口径以课程演示与官方文档为准，未逐一实测。

## 一、pg_rewrite：在线把普通表变成分区表

一张上亿行的存量表要转分区表，常规做法是建新表、导数据、改名，中途表上挂一把八级锁，业务等不起。pg_rewrite 的解法是把锁拆短：它本质上走逻辑复制，从普通表把数据增量复制到事先建好的分区表，等数据追平后，只在最后做一次表名切换（rename），那一刻才短暂获取八级锁。核心函数一行：

```sql
SELECT * FROM partition_table('t1', 'ptab01', 't1_old');
```

源表 t1 转成分区表 ptab01，原表改名 t1_old 保留在现场，切换失败还能回退。调用前有个硬前提：逻辑复制要求表有复制标识（主键或 REPLICA IDENTITY），没有的话直接报错：

```text
ERROR:  Table "t1" has no identity index
```

补上主键就能走通。还有两个细节要留心：其一，序列的状态不随逻辑复制走，切换后新写入的序列值要核对；其二，参数 rewrite_wait_after_load 控制初始数据加载完成后等待其他事务追平的时长，给切换动作留好缓冲窗口。它不重写表结构、不干预查询路径，是「迁移窗口紧张」场景的专职工具。

## 二、pg_pathman：C 语言 Hook 的性能路线，以及它的账单

pg_pathman 是 C 语言插件，通过 planner hook 把自己的分区路由逻辑挂进内核执行路径。在 PG 12 以前，原生分区的性能远不如它，老版本用它做分区是当时的最优解。代价是初始化时会把所有分区配置信息加载进进程内存，分区多时内存消耗可观。它目前的官方定位已经写得很清楚：支持 PG 11 到 15，项目不再做新开发（not under development anymore），只保留 bug 修复，官方建议用户切换到原生分区，因为原生的分区已经足够成熟，pathman 里的绝大部分能力原生都实现了。

插件功能复杂，出过的坑很有代表性。一是自动建分区失控：它支持按数据自动创建分区，按月分区的表插进一条 2100 年的数据，从现在到那时七十五年乘十二个月，一次膨胀九百来个分区。二是内核层的绑定变量相关报错，could not find path key item to sort 与 variable not found in subplan target list，都出在扩展查询协议的执行计划缓存上。三是约束名超长被截断，导致查询时提示约束不存在，排查者靠 GDB 一步步调试才定位到 63 个字符的截断。第三条其实是 PG 的通用规则，值得单独讲透。

### 63 字符：PG 标识符的天花板

PG 里标识符（表名、列名、约束名）最长 63 字节，超长自动截断。实测一条七十多字符的索引名：

```text
NOTICE:  identifier "qsum_pacloud_oscinfo_activity_detail_info_day_10_this_is_a_very_long_constraint_name_for_demo"
         will be truncated to "qsum_pacloud_oscinfo_activity_detail_info_day_10_this_is_a_very"
```

存进目录的名字只剩 63 字符，`current_setting('max_identifier_length')` 也返回 63。两个名字只有尾部不同的大对象，截断后撞名，约束对不上就报 does not exist。命名规范里给标识符留够余量，这类玄学故障就断根了。

### 绑定变量与 plan_cache_mode

报错背后的机制值得展开。PG 执行 SQL 有两种协议：简单查询协议把 SQL 原样发到服务端，每条都完整走一遍解析、规划、执行，psql 交互就是这个模式，拼接 SQL 还带来注入风险；扩展查询协议先把语句模板解析好，后续只传参数绑定执行，`WHERE id = 100、99、95` 这类同形语句只解析一次、复用计划。

PG 并不天真地永远复用：默认 plan_cache_mode=auto，同一预编译语句执行五次后，会评估通用计划与定制计划谁更优再定。遇到绑定变量引发的计划问题，两个开关能立刻止血：服务端 `SET plan_cache_mode = 'force_custom_plan'`，强制每次都从头规划，实测 PREPARE 后在此模式下每次执行都走定制计划；应用侧 Java JDBC 把 preferQueryMode 设为 simple，退回简单协议，一样绕开计划缓存。

## 三、pg_partman：纯 SQL 的运维自动化

pg_partman 是 pg_pathman 的反面路线：纯 SQL 管理扩展，没有 C hook，不干预任何执行路径，分区表的查询完全走内核原生分区机制，插件只在维护动作上消耗资源（自带的后台 worker 定期跑）。自 5.0 起它仅支持管理员身份使用。能力清单围绕运维自动化：自动预建未来分区（可配置预建窗口），过期分区按保留策略自动摘除或归档，还提供把现有普通表的数据迁移进分区表的工具，分区方法覆盖 Range、List、Hash。它一直在维护、跟进 PG 新版本。

与 pg_pathman 的对比一句话能说清：pg_pathman 做的是性能与执行路径加速（C 加 planner hook），pg_partman 做的是运维自动化（纯 SQL 加后台作业）。选型跟着版本与诉求走：现代 PG 版本、重视运维简化，用 pg_partman；12 以前的老版本、对执行路径极度敏感，才轮到 pg_pathman。而 12 以后的版本，多数场景连插件都不需要，原生加一台定时任务就够了。

## 四、TimescaleDB：时序场景的分区表

时序数据有自己的脾气：几乎只写不更新不删除，且价值随时间快速衰减，最近的才是热点。TimescaleDB 就是为此设计的时序引擎插件，它不是原生分区表，但它的超表（hypertable）本质就是一张自动管理的分区表：按时间与空间双维自动切 chunk。

本节用官方镜像 timescale/timescaledb:latest-pg16（TimescaleDB 2.32.1 配 PostgreSQL 16）实测一套完整流程：

```sql
CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE conditions (time TIMESTAMPTZ NOT NULL, device TEXT, temp DOUBLE PRECISION);
SELECT create_hypertable('conditions', 'time', chunk_time_interval => INTERVAL '1 day');
```

插入两天、三台传感器逐小时的数据共 144 行后，查 chunk 清单：

```text
                 chunks
----------------------------------------
 _timescaledb_internal._hyper_1_1_chunk
 _timescaledb_internal._hyper_1_2_chunk
```

两天数据自动落进两个 chunk，一天一个，建分区、命名、维护全程无感，这正是分区表的自动化理想形态。分析侧自带时序函数，time_bucket 按时间桶聚合，比 date_trunc 更贴合时序语义：

```sql
SELECT time_bucket('6 hours', time) AS bucket,
       round(avg(temp)::numeric, 2) AS avg_temp
FROM conditions GROUP BY bucket ORDER BY bucket LIMIT 2;
```

```text
        bucket         | avg_temp
-----------------------+----------
 2026-11-28 00:00:00+00 |    22.92
 2026-11-28 06:00:00+00 |    22.92
```

更有特色的是持续聚集（continuous aggregate）：建一个带 timescaledb.continuous 属性的物化视图，按天按设备聚合平均温度，数据一进来后台就自动算好，相当于一个自动增量刷新的实时报表：

```sql
CREATE MATERIALIZED VIEW conditions_daily
WITH (timescaledb.continuous) AS
SELECT time_bucket('1 day', time) AS day, device,
       avg(temp)::numeric(6,2) AS avg_temp
FROM conditions GROUP BY day, device;
```

```text
          day           |  device  | avg_temp
------------------------+----------+----------
 2026-11-28 00:00:00+00 | sensor-0 |    20.00
 2026-11-28 00:00:00+00 | sensor-1 |    24.21
 2026-11-29 00:00:00+00 | sensor-0 |    20.00
 2026-11-29 00:00:00+00 | sensor-1 |    24.21
```

按时间保留数据、压缩旧 chunk 这类时序治理，它也都有现成开关。时序监控、IoT 场景里，它常常比手工分区表省心一个量级。

## 五、选型收束

| 场景 | 首选 |
|---|---|
| 存量普通表在线转分区表 | pg_rewrite（逻辑复制 + 短暂 rename） |
| PG 12 以前、对执行路径敏感 | pg_pathman（已停止新功能开发，谨慎引入） |
| 现代 PG 的分区自动化与归档 | pg_partman（纯 SQL，持续维护） |
| 时序写入与时间桶分析 | TimescaleDB（超表 + 持续聚集） |
| PG 12+ 常规范围/列表分区 | 原生分区，无需插件 |

插件扩展了原生分区够不到的角落，但也各自带来内存、版本绑定与 bug 的账单，pg_pathman 的十几个已知缺陷就是前车之鉴。先用好原生，缺什么再补什么，是这四章分区故事的最后一条建议。至此第十四章完结，分区表的创建、维护、最佳实践与插件生态已经成套，回顾第十二章的监控工具箱，一套完整的数据库运维体系就此成型。

## 小结

- pg_rewrite 用逻辑复制增量迁移存量数据，最后一次短暂八级锁 rename 完成切换；前提是复制标识（主键），序列状态需人工核对，rewrite_wait_after_load 控制切换缓冲；
- pg_pathman 靠 planner hook 加速执行路径，是 PG 12 以前的最优解；现已停止新功能开发，官方建议回归原生分区；它的三个坑很有代表性：自动建分区被远期数据撑爆、绑定变量触发的内核报错、63 字符截断；
- 标识符最长 63 字节，超长自动截断（max_identifier_length=63），长约束名撞名会引发 constraint does not exist；
- 扩展查询协议解析一次绑定多次，plan_cache_mode 默认 auto 在五次执行后评估通用与定制计划；止血开关是 force_custom_plan 或 JDBC 的 preferQueryMode=simple；
- pg_partman 是纯 SQL 运维自动化：自动预建、按保留策略归档、迁移存量表，查询走原生执行路径、只在维护时耗资源，且持续跟进新版本；
- TimescaleDB 的超表本质是自动分区表（按时间/空间双维 chunk），实测两天数据自动切两个 chunk、time_bucket 聚合、持续聚集自动刷新，时序场景省心一个量级；
- 选型口诀：先原生，缺什么补什么——迁移找 pg_rewrite，自动化找 pg_partman，老版本才找 pg_pathman，时序找 TimescaleDB。

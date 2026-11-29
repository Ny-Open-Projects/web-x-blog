---
disableNunjucks: true
title: "PostgreSQL 性能监控工具"
date: 2026-11-29 22:30:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 性能监控工具

巡检是周期体检，监控是 24 小时心电图。这一节按层次把 PG 生态的性能监控工具过一遍：平台级方案、自带统计插件、命令行仪表盘、缺失指标的补齐思路、执行计划可视化与调优器、监控插件，最后是操作系统层的工具箱。其中 pg_stat_statements 一节在 PostgreSQL 16.4 实例完整实测。

## 一、平台级方案：Pigsty

要整套监控方案，首推开源的 Pigsty。它对 PG 的监控做得十分细致，从实例到数据库、对象各级联动，是目前最全面、最成熟的方案之一。能力不止监控：自动高可用、备份恢复这些 RDS 级体验它都提供，相当于一个开源的全套 RDS 解决方案。监控对象也不限于 PG 本体，Node、Infra、MinIO、Etcd、Redis、Haproxy、Nginx 都在它的看板范围内，RDS、PolarDB、Aurora 这类云数据库也能接。搭一套自建监控平台，从它开始最省力。

## 二、自带插件：pg_stat_statements

不搭平台也要有底线，PG 装完自带、官方一直在维护的 pg_stat_statements 是底线本身：它把每一条 SQL 的调用次数、总耗时、平均耗时、返回行数全部统计下来，是分析「谁在消耗数据库」的第一入口。

启用要两步，先改配置重启（shared_preload_libraries 是 postmaster 级参数），再建扩展：

```text
# postgresql.conf
shared_preload_libraries = 'pg_stat_statements'
```

```sql
CREATE EXTENSION pg_stat_statements;
SELECT pg_stat_statements_reset();   -- 从零开始统计
```

跑一轮 pgbench（4 客户端、60 事务），然后按总耗时取排行：

```sql
SELECT left(query,48) AS query, calls,
       round(total_exec_time::numeric,1)  AS total_ms,
       round(mean_exec_time::numeric,3)   AS mean_ms,
       rows
FROM pg_stat_statements
WHERE query NOT LIKE '%pg_stat%'
ORDER BY total_exec_time DESC LIMIT 5;
```

```text
                      query                       | calls | total_ms | mean_ms | rows
--------------------------------------------------+-------+----------+---------+------
 UPDATE pgbench_accounts SET abalance = abalance  |   240 |    138.9 |   0.579 |  240
 UPDATE pgbench_branches SET bbalance = bbalance  |   240 |     47.6 |   0.198 |  240
 UPDATE pgbench_tellers SET tbalance = tbalance + |   240 |     16.3 |   0.068 |  240
 INSERT INTO pgbench_history (tid, bid, aid, delt |   240 |      3.3 |   0.014 |  240
 SELECT abalance FROM pgbench_accounts WHERE aid  |   240 |      2.6 |   0.011 |  240
```

一屏读出负载画像：最大的消耗者是大表 UPDATE，单次不到 0.6 毫秒但架不住 240 次调用。这些原始值之上可以推衍生指标：总耗时除以观测时间窗得到 QPS，按耗时排序做百分位（P95、P99），按调用次数与时间两个维度分别聚合，Postgres HowTo's 里有一系列现成玩法，适合接入定时采集做成趋势数据。

## 三、命令行仪表盘：pg_top 与 pg_activity

想实时盯着看，操作系统有 top，PG 也有自己的 top。pg_top 就是 top 的 PG 版：实例进程、运行时长、各状态进程数、CPU 使用率一目了然，还能看每个进程各自用了多少 CPU、多少内存、处于什么状态，操作习惯与 top 一致，排序、切换显示都靠快捷键。

pg_activity 走得更细。`sudo -u postgres pg_activity -d postgres` 连上去，除了连接数、内存、CPU，还能看到每秒读写 I/O 量、当前等待事件的分布（比如有多少会话正卡在全表扫描类型的等待上），有多少会话在工作、多少个并行工作进程，每条正在跑的 SQL 直接列在下面。日常盯现场，它比 pg_top 信息量大；pg_view 是 Zalando（Patroni 的作者团队）的作品，风格与两者大同小异，按需选用。

## 四、缺失的指标：负载与 QPS

有一类指标 PG 原生没有，得靠计算。操作系统有 load average（1 分钟、5 分钟、15 分钟三个窗口），能直接反映负载趋势；数据库层面，PG 原生既没有负载指标，也没有现成的 QPS、TPS——想看吞吐，常见做法是在前面挂一层 PgBouncer，`SHOW STATS` 就能看到连接池统计出的吞吐数字。

负载这件事有个容易误会的细节：pg_top 界面上也有个 load，翻了它的代码，这个数字并不是按数据库口径算的，它只是把操作系统层面的负载搬过来展示。真正有价值的是用操作系统同款算法，把数据库层面的繁忙度算成一个「数据库负载」，它能更贴切地反映 PG 实例的运行状况、及时发现潜在趋势，具体做法可以参考「PostgreSQL 的 KPI」这篇入行探秘文章，里面把多种计算路子讲全了。

## 五、执行计划可视化与调优器

第七章啃过的 EXPLAIN 输出又长又密，满屏分析费力，于是有一族把它画出来的工具。pg_flame 把执行计划生成为类似 perf 风格的火焰图，哪里耗时长一目了然；pev（PostgreSQL Explain Visualizer）、explain.depesz.com 与 explain.dalibo.com 三款大同小异，把执行计划粘贴进网页，节点耗时、行数进出、代价分布全部图形化，高消耗节点一眼锁定。

同族里 pgMustard 定位不同：它不只是画出来，还给出解读与优化提示——某个节点丢弃了多少行、索引效率不好、磁盘读偏高，都会配上对应的建议与解释，相当于一个自带 tips 的执行计划顾问。

参数调优有两款在线工具。PGConfigurator 更强大：输入 PG 版本（比如 17）、内存（512G）、盘数（32 块）、磁盘类型（SSD）与 I/O 能力、负载类型（OLTP / 传统 OLTP 偶尔来一条复杂 SQL / 纯分析）、预期连接数、备库数量、WAL 记录格式，它直接生成一整套配置文件，连参数怎么算出来的都有依据。pgtune 上手更简单，应用类型加内存规模，吐出一套基础参数，只是参数要少一些。两个都适合作为调参起点，而不是终点。

## 六、监控插件补遗

三个插件补齐特定维度。pg_stat_kcache 统计到 SQL 级的资源消耗：一条语句花了多少 CPU、多少内存、多少磁盘 I/O，开发者来问「我的 SQL 到底吃了多少 CPU」时，PG 原生没有这个指标，它来回答（本机实测环境未包含该扩展，需单独安装）。pg_sentinel 与 pg_sampler 对标 Oracle 的 ASH，把历史执行过的 SQL 采样留存，回溯「昨天下午三点那阵卡顿在跑什么」时用得上。pg_system_stats 则把 /proc 下的操作系统指标封装成 SQL 函数，登录不了服务器的开发者，在数据库里 SELECT 一下就能看到所在机器的 CPU、内存、磁盘状态。

## 七、操作系统层工具箱

数据库出问题，根子常在操作系统，按资源分门别类备一箱命令：

| 资源 | 工具 | 看什么 |
|---|---|---|
| CPU | top、mpstat、perf | perf 适合深挖：perf top、perf record 抓热点，某参数上线后 CPU 涨了却找不到凶手时用它 |
| 内存 | sar、vmstat、dstat | dstat -a 一屏看全：CPU、磁盘、网络、换页、上下文切换、中断、load average |
| 磁盘 | iostat -x、iotop、blktrace | iotop 抓最占 I/O 的进程；blktrace 追一条 I/O 从提交、调度到驱动各步骤的耗时 |
| 网络 | sar、iftop、nmon | sar 看丢包，iftop 按流量排序，nmon 交互切换（C 看 CPU、N 看网络、D 看磁盘、M 看内存） |

nmon 值得单独点名：一个界面覆盖所有资源，按键即切，是很多 DBA 的常备工具。数据库层提供了足够的接口与插件，操作系统层提供了足够的命令，两层合起来，性能问题的证据链才完整。

## 小结

- 平台级选 Pigsty：监控细致、自带高可用与备份恢复，是当前最全面成熟的开源方案；
- 底线是 pg_stat_statements：实测 pgbench 一轮，240 次调用、总耗时 138.9 毫秒的大表 UPDATE 就是负载大头；衍生指标可算 QPS 与百分位，适合做成趋势采集；
- 实时仪表盘：pg_top 是 PG 版 top，pg_activity 信息量更大（I/O、等待事件、并行进程），pg_view 大同小异；
- PG 原生没有负载与 QPS 指标：PgBouncer 的 SHOW STATS 可补吞吐，数据库负载要用 OS 同款算法自行计算，pg_top 的 load 只是搬运操作系统数值；
- 执行计划可视化三件套（pev、depesz、dalibo）与火焰图 pg_flame 负责画出来，pgMustard 额外给 tips；参数生成器 PGConfigurator 强、pgtune 简单，都当起点不当终点；
- 插件补维度：pg_stat_kcache 管 SQL 级 CPU/内存/磁盘，pg_sentinel/pg_sampler 是 PG 版 ASH，pg_system_stats 把 /proc 封装成 SQL 函数；
- OS 工具箱按 CPU、内存、磁盘、网络四类备齐，perf 与 blktrace 是深挖定位的最后手段。

从下一章起进入安全主题：行列级权限与角色管理，先让数据库「挡住不该看的人」。

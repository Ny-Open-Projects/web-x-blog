---
disableNunjucks: true
title: "PostgreSQL 性能瓶颈排查：指标、操作系统与数据库的三层路径"
date: 2026-11-25 10:16:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 性能瓶颈排查：指标、操作系统与数据库的三层路径

「数据库慢了」是最难回答的问题之一：慢在哪一层？是 SQL 写得差、操作系统过载，还是硬件到顶？这里给出一套分层排查路径：先建立度量标准（怎么才算慢）、再看硬件基座的延迟量级、然后在操作系统层用负载等指标判断「数据库慢是因还是果」，最后下钻到数据库层用 pg_stat_activity、pg_stat_statements、auto_explain 定位具体病灶。所有实测输出均来自 PostgreSQL 16 容器。

## 一、先定度量：怎么才算「慢」

**流量**（QPS/TPS）要辩证看：点查 `SELECT id FROM test WHERE id=1` 的 QPS 与十表关联大查询的 QPS 没有可比性；一秒一行的 INSERT 与一个事务里几十个 SELECT 的 TPS 同样不可比。**延迟**取决于负载类型：OLTP 对响应时间敏感，OLAP 关心吞吐、可容忍更长等待。**饱和度**指资源水位：CPU 长期 100%、内存打爆进入 swap、磁盘 IO 到上限（比如 200MB/s、5000 IOPS）、千兆网卡跑满理论带宽，哪项饱和，瓶颈大概率就在哪层。**错误数**是侧面信号：大量查询排队等执行、查询超时、获取连接等待，都在说明数据库已饱和。**缓存命中率**是直观指标，实测容器里跑完一轮工作负载后：

```sql
SELECT datname, blks_hit, blks_read,
       round(blks_hit * 100.0 / nullif(blks_hit + blks_read, 0), 2) AS hit_ratio
FROM pg_stat_database WHERE datname = current_database();
--  postgres | 565200 | 383 | 99.93
```

但记住 5-7 节的结论：PG 是 Buffer IO 双缓存模型，blks_read 里的「读」可能命中的是 OS page cache 而非物理磁盘。在 PG 实现 AIO/Direct IO 之前，它没有 Oracle 式严格的逻辑读/物理读之分。

「慢」的判定标准也由业务决定。业界经验值：**面向用户的查询超过 100~200ms 就应识别为慢查询，好的查询应低于 10ms**：外卖下单和低优先级预定的容忍度完全不同，先分清负载是 OLTP、OLAP 还是混合，再定阈值。

## 二、硬件基座：延迟金字塔

数据库再快也快不过硬件的地板。常见量级：CPU 的 L1/L2 缓存约 1ns；内存访问约 100ns、带宽几十到几百 GB/s；同机房网络往返约 100μs（超过就要查线缆、光纤、驱动层）；机械硬盘的旋转加寻道在毫秒级，而 NVMe 在几微秒级，**相差三个数量级**。带宽同样在飞速演进：HDD 顺序读写一两百 MB/s、IOPS 百级，现代 NVMe 已到 7~15GB/s 带宽与数十万 IOPS；网卡从千兆到万兆百兆增长了两个数量级。排查性能问题前，先对硬件能力有个量级概念，很多「数据库慢」，本质是「硬件底座配不上数据量」。

同时要分清**因与果**：是数据库自己跑了大查询/批处理/备份导致的慢，还是操作系统被其他应用拖累、硬件饱和连带数据库慢？数据库只是软件，它跑在操作系统与硬件之上，下面两层的任何问题都会转嫁给它。

## 三、操作系统层：负载是第一指标

我最推荐的起手指标是**负载（load average）**：它横跨 CPU 与 IO，既统计正在运行的任务，也统计正在等待磁盘/网络 IO 的任务，堪称系统「温度计」。用大桥类比：负载 1.0 表示桥面刚好满载；1.7 意味着 70% 的车在排队；2.0 是等着的和桥上一样多；3.0 就是两倍。实测这台容器：

```text
$ cat /proc/loadavg
0.21 0.25 0.32 3/866 109
```

远低于 1，系统清爽。经验法则：**大于 0.7 开始关注，超过 1 进入排查，大于 5 系统已经极度卡顿**。负载的趋势同样会讲故事：持续下降说明峰值过去/批量任务结束，此时留意残留的锁与慢查询；持续上升说明查询与 IO 正在排队，需要立即行动；一到周末就回落，则说明是业务周期。PG 原生没有负载指标，社区有基于 pg API 计算数据库自身「负载」的做法可参考。

内存方面，top 的 RES 并不准（包含大量共享库），要看私有内存用 smem（理解成「这个进程断开后能真正还给操作系统多少内存」），并用 /proc/meminfo 的两个值判断 OOM 风险：

```text
CommitLimit:    39932332 kB   ← 绝不 OOM 前提下最多可分配的内存
Committed_AS:    3829896 kB   ← 当前所有进程已申请的总量
```

Committed_AS 未超过 CommitLimit，说明内存充足；一旦反超，OOM 风险高（两者由 vm.overcommit_memory / overcommit_ratio 算出）。CPU 用 top/htop，热点函数用 perf 抓，抓到具体函数就能定位到 PG 的哪个模块（排序、VACUUM 等）；网络用 iperf 测带宽、sar 看丢包分层（硬件/驱动/协议层）；磁盘用 iostat、sar，要量「真正落在设备上的 IO 时间」用 blktrace。

## 四、数据库层：视图与插件

进到 PG 内部，系统视图是第一现场。**pg_stat_activity** 看当前会话：实测一个会话持锁、另一个 UPDATE 同行被卡，第三个会话一查便知：

```text
SELECT pid, pg_blocking_pids(pid) AS blocked_by,
       wait_event_type, wait_event, left(query, 40) AS sql_now
FROM pg_stat_activity
WHERE wait_event_type = 'Lock' AND backend_type = 'client backend';

 pid | blocked_by | wait_event_type |  wait_event   |               sql_now
  88 | {81}       | Lock            | transactionid | UPDATE wl SET val = val WHERE id = 500;
```

谁在等、被谁阻塞、等的什么锁，一目了然。**pg_stat_statements**（需 shared_preload_libraries 预加载）给出语句级 TOP 榜，实测最耗时的前几名：

```text
SELECT left(query, 44) AS query, calls,
       round(total_exec_time::numeric, 1) AS total_ms, rows
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 5;

          query                     | calls | total_ms |  rows
 SELECT pg_sleep($1)                |     1 |   6006.1 |      1
 UPDATE wl SET val = val ...        |     2 |   4019.5 |      2
 INSERT INTO wl SELECT ...          |     1 |    834.4 | 200000
 ANALYZE wl                         |     1 |     95.1 |      0
 SELECT count(*) FROM wl WHERE ...  |     1 |     24.7 |      1
```

UPDATE 的 4 秒里大半是锁等待，配合 pg_stat_activity 的诊断立刻穿到底。**auto_explain** 插件（同样预加载，`auto_explain.log_min_duration` 设阈值）会把超时查询的执行计划自动写进日志，实测日志里出现了完整的 `duration: 16.724 ms plan: / Query Text: ... / Finalize Aggregate ...`，慢查询发生时计划已经留档，事后可查。其他常用件：pg_stat_kcache 统计每条 SQL 耗费的 CPU 与内存、pg_wait_sampling 做等待事件采样、慢日志 log_min_duration_statement（后续章节专门展开）、pg_stat_user_tables / pg_stat_user_indexes / pg_locks 覆盖表、索引与锁的运行统计，这些指标接进 Grafana 就是监控大盘的原料。连接池 pgBouncer 自带 TPS/QPS 指标，可补上 PG 原生缺失的吞吐视图。

这条分层排查路径可以画成一张分层图：

```mermaid
flowchart TD
    M["度量标准：怎么才算慢"] --> H["硬件基座：延迟金字塔"]
    H --> O["操作系统层：负载是第一指标"]
    O --> D["数据库层：视图与插件"]
    M --> M1["流量：QPS/TPS 要辩证看"]
    M --> M2["延迟：面向用户的查询超过 100~200ms 就应识别为慢查询，好的查询应低于 10ms"]
    M --> M3["饱和度：CPU、内存、磁盘、网络哪项饱和，瓶颈大概率就在哪层"]
    M --> M4["错误数是侧面信号，缓存命中率是直观指标"]
    H --> H1["延迟量级：L1/L2 约 1ns、内存约 100ns、同机房网络往返约 100μs"]
    H --> H2["机械硬盘毫秒级，NVMe 几微秒级，相差三个数量级"]
    O --> O1["负载 load average：大于 0.7 开始关注，超过 1 进入排查，大于 5 极度卡顿"]
    O --> O2["内存：CommitLimit 与 Committed_AS 判断 OOM 风险"]
    O --> O3["CPU 用 top/htop 与 perf，网络用 iperf 与 sar，磁盘用 iostat 与 blktrace"]
    D --> D1["pg_stat_activity：谁在等、被谁阻塞、等的什么锁"]
    D --> D2["pg_stat_statements：语句级 TOP 榜"]
    D --> D3["auto_explain：超时查询的执行计划自动写进日志"]
```

## 五、吞吐参考与监控生态

给一个吞吐量级参考：容器内 8 并发点查（主键过滤）pgbench 实测 **tps = 27821、平均延迟 0.288ms**：点查类负载的吞吐与延迟直接对应第一节的度量标准。工具生态里还有两类：AWR 型报告（如 pg_stat_info，组合 pg_stat_statements 与 pg_wait_sampling，产出类似 Oracle AWR 的周期报告，「好的 AWR 是 DBA 的眼睛」）；监控体系则推荐 Prometheus + postgres_exporter 自建采集，配合 Grafana 出图，把第一到第四节的指标全部纳入长期趋势。

## 小结

- 度量五要素：流量（辩证看）、延迟（由负载类型定阈值：用户面 >100~200ms 即慢、<10ms 为好）、饱和度（CPU/内存/磁盘/网络谁饱和瓶颈在谁）、错误数、缓存命中率（PG 无严格逻辑读/物理读之分）；
- 硬件延迟金字塔：L1 1ns → 内存 100ns → 同机房 RT 100μs → HDD 毫秒级 → NVMe 微秒级，三个数量级的差距决定了底座能力；
- 排查顺序：先分清数据库慢是因还是果；OS 层先看负载（大桥类比，>0.7 关注、>1 排查、>5 卡顿），再看 CommitLimit/Committed_AS 的 OOM 余量，perf/sar/blktrace 分层下钻；
- 数据库层三板斧：pg_stat_activity + pg_blocking_pids 看当前阻塞（实测 pid 88 被 {81} 阻塞）、pg_stat_statements 看 TOP 语句、auto_explain 自动留档慢计划；
- 吞吐参考：8 并发点查实测 27821 tps；监控生态用 Prometheus + postgres_exporter + Grafana，AWR 型报告做周期复盘。

定位到瓶颈只是第一步：上面找到了「哪条 SQL 慢」，下一节沿着慢日志体系（log_min_duration_statement 与 pgBadger 等分析工具）把慢 SQL 的发现、归档与治理做成闭环。

---
disableNunjucks: true
title: "PostgreSQL 常规巡检方法"
date: 2026-11-29 22:28:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 常规巡检方法

慢查询日志与报表都是「出事之后」的事后动作，巡检是反过来的主动体检：不等查询变慢、不等磁盘打爆，按周期把隐患提前捞出来。这一节先列一份巡检清单，哪些项必须重点盯，然后用一套可直接抄走的 SQL 在真实实例上做一遍巡检，最后盘点几款开源巡检工具的定位与差异。巡检 SQL 全部在 PostgreSQL 16.4 实例实测。

## 一、巡检巡什么

```mermaid
flowchart TD
    A[巡检清单] --> B[重要巡检项]
    A --> C[常规巡检项]
    B --> B1[数据库年龄与 XID 回卷]
    B --> B2[表膨胀]
    B --> B3[子事务]
    B --> B4[锁队列与死锁]
    B --> B5[长事务]
    B --> B6[WAL 堆积]
    B --> B7[默认分区]
    C --> C1[无效与冗余索引]
    C --> C2[流复制状态]
    C --> C3[参数合理性]
    C --> C4[备份可恢复性]
```

重要巡检项里，排第一的是老生常谈的数据库年龄。PG 的增删改查都要申请事务号，而事务号是个 32 位的有限资源，用完就会回卷（wraparound），数据库为了避免这个命运会定期执行冻结（freeze）操作回收旧事务号。正常情况自动冻结就够了，但三类东西会卡住回收：长事务、复制槽、两阶段提交。它们让某个老事务号一直被引用，年龄就降不下去，逼近 20 亿时数据库会进入强制冻结甚至拒绝连接的自保状态。

表膨胀不必多说，MVCC 的 update、delete 留下死元组，不及时清理，表越来越大，查询效率越来越差。子事务（savepoint）是另一个隐蔽的坑：它的本意是分段回滚，跑到 99 步存一个保存点，之后报错只需从保存点重来。代价是它加速事务号消耗，配合 select for update 会产生大量子事务类型的锁，备库上长事务加子事务的组合还会让查询性能急剧下降。

锁本身也是有限资源，表锁申请超限会直接报 out of shared memory。死锁往往意味着大量锁互相等待，而死锁检测本身也要消耗资源。WAL 堆积是新手最容易掉进去的坑：WAL 日志靠 checkpoint 回收，但复制槽的备库挂了消费不动、逻辑复制消费不动、归档失败，WAL 都会被一直保留，一个 WAL 文件 16MB，堆上一百个一千个，磁盘就打爆了，所以复制槽场景一般要配 max_slot_wal_keep_size 兜底。默认分区像一个来者不拒的垃圾桶，不匹配任何分区的脏数据全进它，时间久了它自己变得巨大，给后续维护埋雷，这个话题在分区章节再展开。

常规巡检项相对零碎：无效、冗余的索引（索引越多写放大越大），对象与 OID 的使用情况，流复制有没有断，参数有没有明显不合理，备份拿出去能不能真恢复出来，系统表的膨胀与使用情况。这一张清单画成大图，就是很多 DBA 桌面上常驻的 DBA Daily。

## 二、一套可以抄走的巡检 SQL

清单有了，落到执行层面就是一组 SQL。下面这套面板在本机 PG 16.4 实例上实测，为了演示「有发现」的样子，先在实例里造了四个隐患：一个从未被扫描的索引、一万条死元组、一个打开后长睡不醒的事务、一个复制槽。

数据库年龄，看每个库距离回卷还有多远：

```sql
SELECT datname, age(datfrozenxid) AS xid_age FROM pg_database ORDER BY 2 DESC;
```

```text
  datname  | xid_age
-----------+---------
 postgres  |     211
 benchtest |     211
 template1 |     211
```

新实例年龄只有两百出头，离警戒线很远；生产库健康值通常在百万到千万级，一旦逼近十亿就要追查冻结为什么停了。长事务与空闲事务，看谁开着事务不干活：

```sql
SELECT pid, usename, state,
       to_char(now()-xact_start, 'HH24:MI:SS') AS xact_age, left(query,44) AS query
FROM pg_stat_activity
WHERE xact_start IS NOT NULL AND pid <> pg_backend_pid()
ORDER BY xact_start;
```

```text
  pid  | usename  | state  | xact_age |                    query
-------+----------+--------+----------+----------------------------------------------
 28070 | postgres | active | 00:00:11 | BEGIN; UPDATE t_insp SET v = v || '-open'; S
```

那个长睡的事务立刻现形。复制槽与 WAL 体量一起看，槽还在但备库死了，就是 WAL 堆积的源头：

```sql
SELECT slot_name, slot_type, active, wal_status FROM pg_replication_slots;
SELECT count(*) AS wal_files, pg_size_pretty(sum(size)::bigint) AS wal_size FROM pg_ls_waldir();
```

```text
 slot_name | slot_type | active | wal_status
-----------+-----------+--------+------------
 insp_slot | physical  | f      |

 wal_files | wal_size
-----------+----------
         2 | 32 MB
```

表膨胀用死元组占比衡量，这个演示表被改了两轮又删了一半：

```sql
SELECT relname, n_live_tup, n_dead_tup,
       round(100.0*n_dead_tup/nullif(n_live_tup+n_dead_tup,0),1) AS dead_pct
FROM pg_stat_user_tables WHERE relname = 't_insp';
```

```text
 relname | n_live_tup | n_dead_tup | dead_pct
---------+------------+------------+----------
 t_insp  |       2000 |      10000 |     83.3
```

死元组占比 83.3%，五个里四个是尸体，就该进 vacuum 清单了。未使用索引看 idx_scan 为零的，这类索引只交写放大税、不出力：

```sql
SELECT schemaname, relname, indexrelname, idx_scan,
       pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_stat_user_indexes WHERE idx_scan = 0
ORDER BY pg_relation_size(indexrelid) DESC;
```

```text
 schemaname | relname |     indexrelname      | idx_scan | size
------------+---------+-----------------------+----------+--------
 public     | t_insp  | idx_insp_v_never_used |        0 | 768 kB
```

再配两个状态类查询收尾：`pg_stat_archiver` 看归档有没有失败（failed_count 非零就是归档出问题），`pg_stat_database` 的 deadlocks 列看死锁次数。这套面板十几条 SQL，塞进 crontab 每天跑一遍，输出留档对比趋势，就是最朴素的自动化巡检。

## 三、几款开源巡检工具

SQL 面板是手搓版，开源社区有几款成型的巡检工具，各有定位。

pg_collector 是一个纯 SQL 脚本，`psql -v ON_ERROR_STOP=1 -f pg_collector.sql` 一条命令跑完，直接生成 HTML 报告。报告覆盖数据库大小、参数设置、XID 回卷、表空间、表膨胀、孤儿事务、序列、负载、大对象、无效索引、流复制、schema 与系统表状态。纯 SQL 意味着脚本可以 vi 打开按需修改，讲师就基于它改过一版能在 Greenplum 上运行的巡检 SQL，适配国产库或 PG 系分布式库时，这条路子最灵活。

pg_gather 出生更早，同样是纯 SQL 脚本，psql 跑完出 HTML 报告，覆盖内容大同小异。它的特色是报告里有一节 important findings（重要发现）：等待事件不再是干巴巴的名字，而是逐条解释含义，比如 client read 是「等待客户端发送下一个请求」，再列出空闲事务、阻塞事件这类需要人工关注的重要事件，相当于替你做了第一层判读。

postgresql.checkup 是 Postgres AI 公司出品的新一代工具，智能程度最高。报告按 observations（观察）、conclusions（结论）、recommendations（建议）三段组织，每个巡检项带 P1、P2、P3 优先级：比如版本项报 P2，意思是提示做小版本升级；P1 则是必须立刻处理的严重问题，报告还会贴心附上最佳实践文章。它出自 Postgres HowTo's 背后的团队，把散落各处的短小精悍的经验文章串进了工具。

还有一款轻量工具 pgcheck：把民间流传的各类好 SQL（官方 pg_blockings 与 pg_locks 直接看「谁锁谁」并不直观，社区有更直观的写法）汇总成一个一键 shell 脚本，冻结情况、连接、长事务、膨胀、哪些表需要 vacuum、索引创建情况、归档、等待事件，跑一遍全出来。

需要说明的是，以上工具本体来自 GitHub，本次写作环境访问 GitHub 不可达，工具未逐一实测，定位与功能口径以课程演示为准；第二节那套巡检 SQL 则全部实测，读者可以直接抄走。选型上，postgresql.checkup 重在问题分析与解决建议，适合当主力；pg_collector 纯 SQL 可魔改，适合异构环境；pg_gather 的重要发现适合作为判读参考。

## 小结

- 巡检清单：数据库年龄（长事务、复制槽、两阶段提交卡住冻结回收）、表膨胀、子事务（加速事务号消耗、备库上拖垮查询）、锁队列与死锁（表锁超限报 out of shared memory）、WAL 堆积（槽不消费、归档失败，16MB 一个很快打爆磁盘，max_slot_wal_keep_size 兜底）、默认分区来者不拒；
- 常规项：无效与冗余索引、对象与 OID、流复制状态、参数合理性、备份可恢复性、系统表膨胀；
- 实测巡检面板：age(datfrozenxid) 看年龄、pg_stat_activity 看长事务、pg_replication_slots 与 pg_ls_waldir 看 WAL、n_dead_tup 占比看膨胀（实测 83.3%）、idx_scan=0 看未用索引（实测 768kB 白养着）、pg_stat_archiver 看归档、pg_stat_database 看死锁；
- 工具定位：pg_collector 纯 SQL 可改可适配、pg_gather 多一层 important findings 判读、postgresql.checkup 三段式报告带 P1-P3 优先级最智能、pgcheck 一键汇总民间好 SQL；
- 巡检是周期体检，下一节性能监控是 24 小时心电图，两者配合才是完整的健康体系。

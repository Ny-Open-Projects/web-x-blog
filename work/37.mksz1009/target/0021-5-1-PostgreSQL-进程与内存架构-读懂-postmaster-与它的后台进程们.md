---
disableNunjucks: true
title: "PostgreSQL 进程与内存架构：读懂 postmaster 与它的后台进程们"
date: 2026-11-25 09:40:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 进程与内存架构：读懂 postmaster 与它的后台进程们

平时执行 SQL，感觉就是客户端发请求、数据库返结果；但在数据库内部，是一整套各司其职的进程与内存结构在协同工作。这一节进入系统架构篇：PG 采用 C/S 模型与多进程架构（这是它与 MySQL 线程模型的根本区别），理解这套架构是后续学习 WAL、Buffer 管理、优化器的地基。所有演示在 PostgreSQL 16 容器实测，进程树与进程地图都是真实输出。

## 一、C/S 模型：一个连接一个进程

PG 是标准的客户端/服务器（Client/Server）模型。客户端可以是 psql、JDBC 程序，也可以是 pgAdmin、DBeaver 这类图形工具。服务端的主控进程叫 **postmaster**，一个类似管家的角色：收到连接请求后，先过 pg_hba.conf 这道「防火墙」，通过后就 **fork 一个新的后端进程（Backend Process）**，专门负责与这个客户端通信、执行 SQL。每个连接对应一个独立的进程，互相之间互不干扰；一个连接崩溃也不会拖垮其他连接，这正是多进程架构的隔离优势。

```mermaid
flowchart TB
    C1["客户端 1"] --> P
    C2["客户端 2"] --> P
    C3["客户端 3"] --> P
    P(("postmaster 主控进程")) --> B1["backend 进程 1"]
    P --> B2["backend 进程 2"]
    P --> B3["backend 进程 3"]
    P --> AUX["辅助进程们 checkpointer bgwriter walwriter autovacuum launcher 等"]
    B1 --- SM
    B2 --- SM
    B3 --- SM
    AUX --- SM
    SM(("共享内存 Shared Memory")) --> DISK[("磁盘 base 目录与 pg_wal")]
```

上图是整体架构：客户端连接 postmaster，postmaster 为每个连接 fork 后端进程，所有进程通过共享内存与轻量级锁协作，数据最终落在磁盘（base 目录与 pg_wal）。服务端内部分三层：连接与后端进程、共享内存、存储层。

## 二、后台进程全家桶：实测进程树

启动一个实例后，实测 postmaster（PID 104）的直接子进程：

```text
  PID CMD
  105 postgres: checkpointer
  106 postgres: background writer
  108 postgres: walwriter
  109 postgres: autovacuum launcher
  110 postgres: logical replication launcher
```

五个辅助进程，各司其职：

- **checkpointer（检查点进程）**：定期把共享缓冲区里的所有脏页刷写到磁盘。每次检查点完成后，数据库就达到一个一致状态，它是 WAL 与磁盘数据文件一致性的关键机制，原理在后面章节展开；
- **background writer（后台写进程）**：如果全靠检查点「一股脑」刷脏页，会产生 I/O 尖刺冲击业务。bgwriter 定期从共享缓冲区里挑出脏页慢慢写掉，摊平 I/O 高峰；
- **walwriter（WAL 写进程）**：与 bgwriter 思路相同，只是对象换成 WAL Buffer，定期把预写日志缓冲区刷到 WAL 文件；
- **autovacuum launcher**：PG 的「垃圾清理调度员」。MVCC 机制下 UPDATE/DELETE 会在原位置留下死元组，就像吃完外卖垃圾还堆在房间里，autovacuum 定期派 worker 清理垃圾回收空间，同时顺带收集统计信息；也可以手动 VACUUM；
- **logical replication launcher**：逻辑复制场景下负责按需创建相应的 worker 进程。

两个容易疑惑的点：其一，日志进程 logger 只有在开启 logging_collector 参数后才会出现，默认关闭时日志走 stderr 所以实测进程树里没有它；其二，老教材里的 **stats collector 进程在 PG 15 起已被移除**：它原本负责收集表有多少行、不同值的分布、高频值等统计信息供优化器使用（知己知彼，百战不殆），以前每秒把统计写磁盘会产生 I/O 尖刺，PG 15 起统计信息改走共享内存直接传递，进程随之消失。

## 三、进程地图：pg_stat_activity 一览无余

进程视角不止 ps 一条路，SQL 里查 pg_stat_activity 就能看到全部进程（实测）：

```sql
SELECT pid, backend_type, coalesce(state, '-') AS state FROM pg_stat_activity ORDER BY pid;
```

```text
 pid |         backend_type         | state
-----+------------------------------+--------
 105 | checkpointer                 | -
 106 | background writer            | -
 108 | walwriter                    | -
 109 | autovacuum launcher          | -
 110 | logical replication launcher | -
 123 | client backend               | active
```

再开两个 psql 会话各执行一条 `SELECT pg_sleep(6)`，几秒内观察 client backend（实测）：

```text
 pid |  backend_type  | state  |          query
-----+----------------+--------+--------------------------
 127 | client backend | active | SELECT pg_sleep(6)
 128 | client backend | active | SELECT pg_sleep(6)
 130 | client backend | active | SELECT pid, backend_type
```

两个新连接各自 fork 出了独立的 backend 进程（127、128），连同查询方自己的连接（130）一起出现在进程地图里，「一个连接一个进程」不再是抽象概念。ps 命令同样可验证：`ps --ppid <postmaster的PID>` 列出全部子进程，进程的父进程都是 postmaster，树状结构一目了然。

## 四、内存架构：共享内存与本地内存

PG 的内存分两大块。**共享内存**又细分两种：定长共享内存（initdb/启动时就按参数分配好），包括 shared_buffers（数据缓冲区，读数据先查它、没有再读磁盘并放入缓冲区，是数据库的核心缓存）、WAL Buffer（所有修改先写预写日志缓冲区，再刷到 WAL 文件）、锁与各类元数据；以及**动态共享内存**：按需分配，PG 9.6 引入并行扫描后，多个并行 worker 之间的通信就靠它（人多力量大，一条 SQL 可以用多个 CPU 核心共同计算）。

**本地内存**（Per-Backend Memory）则是每个后端进程的私有领地：work_mem 放哈希 join、聚合、排序的中间结果；maintenance_work_mem 供 CREATE INDEX、VACUUM 等维护操作；temp_buffers 服务临时表。它们不与其他连接共享，这也解释了为什么 work_mem 设太大会在多连接下放大成内存危机（调优一节的结论在此落地）。实测这组参数的出厂值（PostgreSQL 16）：

```text
         name         | setting | unit
----------------------+---------+------
 maintenance_work_mem | 65536   | kB
 shared_buffers       | 16384   | 8kB
 temp_buffers         | 1024    | 8kB
 wal_buffers          | 512     | 8kB
 work_mem             | 4096    | kB
```

shared_buffers 16384 × 8KB = 128MB 出厂默认，正是调优一节说要改成物理内存 25% 的那个参数；work_mem 4MB、maintenance_work_mem 64MB 也与之前的经验值相印证。

## 小结

- PG 采用 C/S 模型 + 多进程架构：postmaster 收连接、过 pg_hba 防火墙后为每个连接 fork 独立的 Backend Process，隔离性好于线程模型，这是与 MySQL 的本质差异。
- 后台进程实测五件套：checkpointer（刷脏页保一致）、background writer（摊平 I/O 尖刺）、walwriter（刷 WAL Buffer）、autovacuum launcher（清理 MVCC 垃圾 + 收集统计）、logical replication launcher；logger 需开启 logging_collector 才有。
- stats collector 进程在 PG 15 被移除，统计信息改走共享内存，消除了周期性磁盘 I/O 尖刺。
- pg_stat_activity 的 backend_type 列就是一张进程地图，实测新增连接立即多出一个 client backend；ps --ppid 可查看 postmaster 的进程树。
- 内存两分法：共享内存（定长：shared_buffers/WAL Buffer/锁；动态：并行 worker 通信）+ 本地内存（work_mem/maintenance_work_mem/temp_buffers），出厂值实测 shared_buffers=128MB、work_mem=4MB、maintenance_work_mem=64MB。
- 这套架构是理解 WAL、MVCC、Buffer 管理、优化器与性能排查的地基，值得对着自己的实例多看几遍。

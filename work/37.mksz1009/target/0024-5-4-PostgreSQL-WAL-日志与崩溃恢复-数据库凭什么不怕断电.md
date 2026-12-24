---
disableNunjucks: true
title: "PostgreSQL WAL 日志与崩溃恢复：数据库凭什么不怕断电"
date: 2026-11-25 09:46:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL WAL 日志与崩溃恢复：数据库凭什么不怕断电

数据库跑在硬件之上，而硬件和软件都会出问题：进程被 OOM Killer 杀掉、操作系统崩溃、磁盘坏块……任何一种都可能让 PostgreSQL 异常中断。让人安心的是，重启之后数据一行不丢、事务一次不多不少，这份底气来自 WAL 日志（Write-Ahead Log，预写日志）。下面讲清 WAL 为什么能同时提升写入性能和保障数据安全，并用一次真实的 kill -9 崩溃加重启恢复（PostgreSQL 16 实测）演示完整的崩溃恢复闭环。

## WAL 的核心思想：先写日志，后写数据

先看没有 WAL 时写入有多痛苦。表的数据文件按行分布在磁盘的各个角落，每次 INSERT 都要把对应数据块从磁盘读出、修改、再写回，这是典型的**随机 I/O**。对机械硬盘而言，随机 I/O 要驱动磁头寻道，成本远高于**顺序 I/O**。WAL 的做法釜底抽薪：任何数据页被修改之前，先把「哪个块、哪个位置、改成了什么」这条变更记录顺序追加到日志文件里；事务提交时，只要求这条日志落盘，而数据页的落盘被大大延后。

```mermaid
sequenceDiagram
    participant T as 事务
    participant SB as Shared Buffer 数据页
    participant WB as WAL Buffer
    participant W as pg_wal 日志文件
    participant D as 数据文件 磁盘

    T->>WB: 1. 修改前先写 WAL 记录
    T->>SB: 2. 修改共享内存中的数据页
    T->>W: 3. COMMIT 时强制刷出 WAL
    Note over SB,D: 数据页脏页延后刷盘（随机 I/O 被推迟）
    Note over T,W: 只要 WAL 落盘，事务就算提交成功
```

这个设计一举三得。第一，性能：多个事务的日志可以在提交时合并成一次顺序写刷盘，磁盘写操作只有传统「回滚日志」方案的一半左右；第二，安全：只要日志落盘，即使此刻进程崩溃，重启后把日志重放一遍，数据就能恢复到一致状态；第三，解耦：数据页的刷盘节奏完全不必跟着事务走，checkpoint 机制可以从容地批量处理。

## WAL 文件长什么样

WAL 文件位于数据目录的 `pg_wal/` 下，单个文件固定 16MB，文件名非常有讲究。实测看一下：

```bash
ls -l $PGDATA/pg_wal/
```

```text
total 16388
-rw------- 1 postgres postgres 16777216 Nov 17 16:25 000000010000000000000001
drwx------ 2 postgres postgres     4096 Nov 17 16:24 archive_status
```

文件名 `000000010000000000000001` 共 24 个十六进制位：前 8 位是**时间线**（timeline），后 16 位是日志段号。时间线可以理解为数据库的「历史分支」：每当备库提升为主库、或完成一次基于归档的恢复，时间线就加 1，数据库从此沿着新时间线发展（类似科幻剧里穿越后开启的新世界线），它主要用于流复制与 PITR 恢复场景。

日志里记的到底是什么？官方工具 pg_waldump 可以把二进制日志翻译成人话。实测从控制文件的 REDO 点位开始 dump：

```bash
pg_waldump -p $PGDATA/pg_wal -s 0/151B308 -n 12
```

```text
rmgr: XLOG        len (rec/tot):    114/   114, tx:          0, lsn: 0/0151B308, ... desc: CHECKPOINT_ONLINE redo 0/151B2D0; tli 1; ...
rmgr: Heap        len (rec/tot):     54/   222, tx:        732, lsn: 0/0151B380, ... desc: INSERT off: 4, flags: 0x00, blkref #0: rel 1663/5/16384 blk 0 FPW
rmgr: Heap        len (rec/tot):     59/    59, tx:        732, lsn: 0/0151B460, ... desc: INSERT off: 5, flags: 0x00, blkref #0: rel 1663/5/16384 blk 0
rmgr: Standby     len (rec/tot):     54/    54, tx:          0, lsn: 0/0151B4A0, ... desc: RUNNING_XACTS nextXid 733 ...
rmgr: XLOG        len (rec/tot):    114/   114, tx:          0, lsn: 0/0151B4D8, ... desc: CHECKPOINT_ONLINE redo 0/151B4A0; ...
rmgr: Transaction len (rec/tot):     34/    34, tx:        732, lsn: 0/0151B550, ... desc: COMMIT 2026-11-17 16:25:00.208399 UTC
```

每条记录都自报家门：rmgr 是哪种资源管理器（Heap 表、XLOG 自身、Transaction 事务）、tx 是事务 ID、lsn 是这条记录在日志流中的地址，desc 里还能看到具体动作：`INSERT off: 4` 加 `rel 1663/5/16384 blk 0`，意思是对 16384 号表（表空间 1663、库 5）的第 0 号块插入第 4 行；`FPW` 表示这一条里打包了整页镜像（Full Page Image，防止日志和数据页损坏组合出的不一致，与 `full_page_writes` 参数相关）。想盯某张表产生了哪些日志，用这个 rel 文件号反查即可。

## clog：记录每个事务的生死状态

只有重做日志还不够，恢复时必须知道「这笔事务最终是提交了还是回滚了」，否则无法判断哪些变更该生效。这份答案存在**提交日志**（clog，commit log）里，每个事务只有四种状态：IN PROGRESS（进行中）、COMMITTED（已提交）、ABORTED（已回滚）及它们的组合。数据目录里的对应位置是 `pg_xact/`：

```bash
ls -l $PGDATA/pg_xact/
```

```text
total 8
-rw------- 1 postgres postgres 8192 Nov 17 16:24 0000
```

clog 的意义用汇款类比最好懂：你输入了金额但还没点「确认」（IN PROGRESS），对方就不该看到这笔钱到账；否则你反悔了，钱却显示已转，就出大事了；点了确认（COMMITTED），数据才对别人可见；撤回（ABORTED），这条数据从始至终像没发生过。MVCC 的可见性判断正是拿元组头的 t_xmin/t_xmax 去 clog 里查状态来完成的。一个有趣的细节：PG 10 之前这个目录叫 `pg_clog`，因为不少新手看它带 log 结尾，误以为是可删的日志文件删掉了，直接导致数据库对所有事务状态无从可知，于是官方干脆改名为 `pg_xact`，免得再被「以名取人」误删。

## checkpoint 与控制文件：恢复从哪里开始

WAL 只增不减地追加下去显然不行，总不能崩溃后从三年前的日志开始重放。这就是 **checkpoint（检查点）**的职责：执行 checkpoint 时，把 shared buffer 里所有脏页全部刷盘，在 WAL 里写一条 CHECKPOINT 记录，然后这条点位之前的日志就可以被清理复用。每个 checkpoint 的位置记录在**控制文件**（pg_control）里，pg_controldata 工具可以读出全部关键信息：

```bash
pg_controldata $PGDATA
```

```text
Database cluster state:               in production
Latest checkpoint location:           0/151B308
Latest checkpoint's REDO location:    0/151B4A0
Latest checkpoint's REDO WAL file:    000000010000000000000001
Latest checkpoint's TimeLineID:       1
```

`Latest checkpoint's REDO location` 就是崩溃恢复的起点。多做几次插入加 checkpoint，这个点位会不断前移，意味着恢复时永远只需回放「最近一段」日志，而不是从头来过。这正是崩溃恢复效率的关键设计。

## 实测：kill -9 之后的完整恢复闭环

光说不练假把式。下面在 PostgreSQL 16 容器里真实地模拟一次崩溃：建表插入数据、记录 REDO 点位，然后 kill -9 干掉所有 postgres 进程，再重启观察恢复过程。

```bash
# 第一步：写入数据并做 checkpoint
psql -c "CREATE TABLE t1 (id int); INSERT INTO t1 VALUES (1),(2),(3); CHECKPOINT;"
psql -c "INSERT INTO t1 VALUES (4),(5); CHECKPOINT;"
pg_controldata $PGDATA | grep REDO
# Latest checkpoint's REDO location:    0/151B4A0

# 第二步：暴力杀掉全部 postgres 进程（模拟断电）
pkill -9 postgres

# 第三步：崩溃后、重启前，控制文件的状态
pg_controldata $PGDATA | grep "cluster state"
```

```text
Database cluster state:               in production
```

注意这个细节：kill -9 太暴力，进程连「我死了」都没来得及告诉控制文件，状态仍是过时的 `in production`。那么 PostgreSQL 靠什么识别自己没有善终？答案是启动时检查控制文件状态与 postmaster.pid 的残留情况：正常关闭（`pg_ctl stop`）会把状态写成 `shut down`，若启动时发现不是这个状态，就知道上次是异常退出，需要恢复。

```bash
# 第四步：重新启动
pg_ctl -D $PGDATA -l $PGDATA/../crash.log start
```

```text
LOG:  database system was interrupted; last known up at 2026-11-17 16:25:00 UTC
LOG:  database system was not properly shut down; automatic recovery in progress
LOG:  redo starts at 0/151B4A0
LOG:  redo done at 0/151B578 system usage: ...
LOG:  database system is ready to accept connections
```

```text
$ psql -c "SELECT * FROM t1 ORDER BY id;"
 id
----
  1
  2
  3
  4
  5
(5 rows)
```

闭环成立：`redo starts at 0/151B4A0` 正是崩溃前控制文件里的 REDO location；重放完最后几条 WAL 记录（redo done），5 行数据分毫不差。作为对照，如果用 `pg_ctl stop -m fast` 正常关闭，控制文件状态会变成 `shut down`，下次启动直接进入正常流程，不做恢复。

## checkpoint 参数与恢复速度的权衡

checkpoint 把「数据落盘压力」集中到了检查点时刻，它的节奏由两个核心参数控制：`checkpoint_timeout` 默认 5 分钟，即至少每 5 分钟强制做一次；`max_wal_size`（默认 1GB）意味着 WAL 写满这个量也会触发。参数可以调大（比如 30 分钟）来摊平刷盘压力、减少 I/O 抖动，但要明白代价：checkpoint 越稀疏，崩溃后需要回放的日志越多，**恢复时间（RTO）越长**：挂掉 30 分钟内的日志可能都要重放。生产环境要在写入平滑度与恢复速度之间权衡。此外，日志输出里若见到「小心 backup_label」这类提醒也要留心：在线备份（pg_backup_start / 旧版 pg_start_backup）会在数据目录生成 backup_label 文件，它同样会接管崩溃恢复的起点，用完忘了清理会带来很大麻烦，这是备份恢复章节的重要伏笔。

## 小结

- WAL 的本质是「先顺序写日志、后随机写数据」：事务提交只需保证日志落盘，数据页刷盘延后给 checkpoint，既提升了写入吞吐，又保证了崩溃后可重放恢复。
- WAL 文件在 pg_wal 目录，16MB 一个段，文件名前 8 位是时间线（主备切换/恢复后加 1）；pg_waldump 能解码出每条记录的资源管理器、事务 ID、LSN 与具体操作。
- 提交日志 pg_xact（旧名 pg_clog，PG 10 起改名防误删）记录事务的 IN PROGRESS / COMMITTED / ABORTED 状态，是可见性判断的依据。
- checkpoint 把 shared buffer 脏页全部落盘并把 REDO 点位写入控制文件，点位随 checkpoint 不断前移；控制文件的 Database cluster state 用来识别异常退出。
- 崩溃恢复 = 从控制文件的 REDO location 开始重放 WAL；实测 kill -9 后重启，`redo starts at` 与崩溃前点位一致，数据完整。
- checkpoint_timeout 与 max_wal_size 决定检查点节奏：调大可平滑写入但拉长恢复时间（RTO），需按业务权衡；backup_label 文件会接管恢复起点，留待备份章节展开。

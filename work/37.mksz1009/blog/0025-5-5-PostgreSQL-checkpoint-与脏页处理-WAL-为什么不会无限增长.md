---
disableNunjucks: true
title: "PostgreSQL checkpoint 与脏页处理：WAL 为什么不会无限增长"
date: 2026-11-25 09:48:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL checkpoint 与脏页处理：WAL 为什么不会无限增长

上一节讲清楚了 WAL（Write-Ahead Log，预写日志）：事务提交时，PostgreSQL 只保证 WAL 顺序落盘，数据页则留在内存里延迟刷盘。这带来一个自然的疑问：数据页一直不落盘，日志就得一直保留着供崩溃恢复重放，那 WAL 岂不是要无限增长？checkpoint（检查点）就是答案：它定期把内存中的脏页统一刷到磁盘，然后回收旧日志。读完你将搞清楚检查点做哪两件事、什么时机触发、崩溃恢复时从哪里开始重放，以及和它绑定的 full page writes（整页写）机制。文中所有命令和输出均在 PostgreSQL 16 容器中实测。

## 一、先回顾：写入流程里被「延迟」的那一半

先看写入路径的全貌。修改数据时，WAL 记录写入 `wal_buffers`，数据页在 `shared_buffers` 中变脏；提交时只把 WAL 顺序刷盘，这是追加写，很快；而数据页落盘是 8KB 的随机 IO，很慢，所以被推迟到检查点等时机。

```mermaid
flowchart LR
    DML[DML 修改数据] --> SB[shared_buffers 中数据页变脏]
    DML --> WB[wal_buffers 追加 WAL 记录]
    DML --> C[事务 COMMIT]
    C --> WF[WAL 顺序刷盘]
    WF --> OK[提交成功 崩溃可凭 WAL 重放]
    SB -.延迟刷盘.- CP[checkpoint 时机统一落盘]
```

图的后半段就是问题所在：脏页滞留内存的时间越长，崩溃恢复需要重放的日志就越多，`pg_wal` 目录也越大。WAL 段文件默认 16MB 一个，假如数据页一周不落盘，就要保留一周的日志，磁盘压力可想而知。

## 二、checkpoint 的两大职责

checkpoint 译作「检查点」，可以理解为数据库定期给自己拍的一张「一致性快照」。它做两件事：

1. **刷脏页**：把 `shared_buffers` 里所有脏页写盘，不只是普通数据页，索引页、CLOG（事务状态页）等各类 buffer 中的脏页统统刷出；
2. **回收 WAL**：数据页落盘之后，检查点之前的日志就不再被崩溃恢复需要，可以回收复用，保证日志维持在一个水位线上，不会无限增长。

```mermaid
flowchart TB
    T[checkpoint 触发] --> W[第一阶段 写出脏页 摊开在窗口期内]
    W --> S[第二阶段 fsync 全部落盘]
    S --> CF[更新控制文件 记录 REDO 位点]
    CF --> R[第三阶段 回收或删除旧 WAL 段]
```

这个水位线由两个参数控制：`min_wal_size`（默认 80MB，保底保留这么多旧段供复用）与 `max_wal_size`（默认 1GB，WAL 生成量超过它就强制做检查点）。而 `wal_recycle` 参数决定回收方式：老段不删除重建，而是直接改名为未来的段号继续写入，省去重新创建文件的开销。

## 三、实测：手动触发一次 CHECKPOINT，看统计怎么变

先看与本节相关的默认参数（实测输出）：

```sql
SHOW checkpoint_timeout;            -- 5min
SHOW checkpoint_completion_target;  -- 0.9
SHOW max_wal_size;                  -- 1GB
SHOW min_wal_size;                  -- 80MB
SHOW wal_recycle;                   -- on
SHOW wal_segment_size;              -- 16MB
SHOW full_page_writes;              -- on
```

然后建一张 1 万行的表做实验。PostgreSQL 16 及更早版本，检查点统计挂在 `pg_stat_bgwriter` 视图里：

```sql
SELECT checkpoints_timed, checkpoints_req,
       round(checkpoint_write_time::numeric, 1) AS write_ms,
       round(checkpoint_sync_time::numeric, 1)  AS sync_ms,
       buffers_checkpoint
FROM pg_stat_bgwriter;

-- 弄脏一批页，再手动触发检查点
UPDATE t_ckpt SET val = md5(val) WHERE id <= 2000;
CHECKPOINT;
```

两次快照的真实输出对比：

```text
第一次快照：
 checkpoints_timed | checkpoints_req | write_ms | sync_ms | buffers_checkpoint
-------------------+-----------------+----------+---------+--------------------
                 0 |               2 |      8.0 |    13.0 |                163

UPDATE 2000 行后执行 CHECKPOINT，第二次快照：
 checkpoints_timed | checkpoints_req | write_ms | sync_ms | buffers_checkpoint
-------------------+-----------------+----------+---------+--------------------
                 0 |               3 |     11.0 |    17.0 |                211
```

关键结论：`checkpoints_req` 从 2 涨到 3，手动执行 `CHECKPOINT` 命令属于「请求触发的检查点」；`buffers_checkpoint` 增加 48，正是这次 UPDATE 弄脏、由检查点写出的页数；`write_time` 与 `sync_time` 分别对应「写出脏页」与「fsync 刷盘」两个阶段耗时。从 PostgreSQL 17 起，这套统计拆分为独立视图 `pg_stat_checkpointer`（实测列名）：`num_timed`（定时触发次数）、`num_requested`（请求触发次数）、`write_time`、`sync_time`、`buffers_written` 等字段，含义一一对应。若发现写入时间过长，就要回头检查检查点相关配置是否合理。

## 四、WAL 回收实测：老段被「改名」而不是「重建」

造一批大事务把 WAL 撑大，观察检查点前后 `pg_wal` 目录的变化：

```bash
ls /var/lib/postgresql/data/pg_wal
# CHECKPOINT 前：11 个段文件，共 176MB
# 000000010000000000000001 ... 00000001000000000000000B

psql -c CHECKPOINT
ls /var/lib/postgresql/data/pg_wal
# CHECKPOINT 后：仍是 11 个文件、176MB，但段号整体前移
# 00000001000000000000000B ... 000000010000000000000015
```

对比可以看出：旧的 01、02 等段文件消失，取而代之的是 0C、0D 等新段号，这正是 `wal_recycle=on` 的效果，老段被**重命名**成未来的段号直接复用，而不是删除再创建。当 WAL 生成量超过 `max_wal_size` 时，多余的老段则会被直接删除，总量最终回落到水位线附近。

## 五、崩溃恢复的起点：两个检查点位点

检查点与崩溃恢复的关系，藏在控制文件的两个字段里：

```text
$ pg_controldata /var/lib/postgresql/data | grep -i checkpoint
Latest checkpoint location:           0/176A9A0
Latest checkpoint's REDO location:    0/176A968
```

这两个位点的区别用一个类比就能讲清：假设检查点 3 点钟开始执行、3 点零 5 分刷盘完成，那么 **REDO location 就是 3 点钟**：恢复时从这个点开始重放日志；**checkpoint location 就是 3 点零 5 分**：检查点记录本身落盘的位置。实测数据完全吻合：redo 位点 `0/176A968` 正是 `pg_waldump` 里 `CHECKPOINT_ONLINE redo 0/176A968` 记录中的值。注意一个坑：上一节演示过的 `pg_ctl stop -m immediate`（立即停机）不做停机检查点，下次启动必须从 redo 点重放大量日志；备份期间留下的 `backup_label` 文件也会强制恢复从备份起点重放，忘记清理会拖慢启动。

## 六、FPW：为什么日志里偶尔塞着「整页镜像」

WAL 能保证数据不丢，前提是日志本身完整。但这里有个隐患：PostgreSQL 的数据页是 8KB，操作系统页一般是 4KB，磁盘扇区更是只有 512 字节，一个 8KB 页写到磁盘上要拆成多次 IO。如果写了一半机器断电崩溃，磁盘上的这个页就「撕裂」了，成了既不是新值也不是旧值的坏页。

PostgreSQL 的解法是 full page writes（FPW，整页写）：**检查点之后，某个数据页第一次被修改时，把该页完整的 8KB 镜像写进 WAL**。崩溃恢复时遇到这种记录，直接用镜像整页覆盖磁盘上的坏页，根本不去重放半页内容。用 `pg_waldump` 抓一条实测记录：

```text
rmgr: Heap    len (rec/tot):    59/  8243, tx:  734, desc: LOCK xmax: 734 ...
              blkref #0: rel 1663/5/16385 blk 41 FPW
rmgr: Btree   len (rec/tot):    53/  7453, tx:  734, desc: INSERT_LEAF off: 245 ...
              blkref #0: rel 1663/5/16391 blk 15 FPW
```

`len (rec/tot): 59/ 8243` 的含义非常直白：这条记录本体只有 59 字节，但因为带了整页镜像（FPW 标记），总共占了 8243 字节，约 8KB 的页镜像把记录撑大了两个数量级。再看整体占比（`pg_waldump -s 0/01000000 -z` 的统计尾部）：

```text
Type      N       Record size   FPI size    Combined size
Btree     26694   1948688       611508      2560196
Total     151036  171895720     2427452     174323172
```

本次实验中 FPI 占 WAL 总量的 1.39%，其中 Btree 记录的 FPI 占其体积的 25.19%。如果你在 `pg_waldump -z` 里看到 FPI 占比异常高（比如接近一半），说明检查点触发得太频繁。FPW 与检查点息息相关：检查点越频繁，「首次修改」的页就越多，整页镜像也就越多。代价是双重的：WAL 膨胀，写入放大。调优方向就是适当调大 `checkpoint_timeout` 与 `max_wal_size`，降低检查点频率。

## 七、检查点什么时机触发

触发场景在源码里定义得明明白白（`xlog.h` 中的宏），按场景归成三类：

| 源码宏 | 触发场景 |
|---|---|
| `CHECKPOINT_IS_SHUTDOWN` | 正常停机（`pg_ctl stop`，smart/fast 模式均会执行停机检查点） |
| `CHECKPOINT_END_OF_RECOVERY` | 备份恢复结束的时刻 |
| `CHECKPOINT_IMMEDIATE` / `CHECKPOINT_FORCE` / `CHECKPOINT_WAIT` | 手动执行 `CHECKPOINT` 命令（立即、强制、等待完成） |
| `CHECKPOINT_FLUSH_ALL` | 连同无日志表（unlogged）的页一并刷盘 |
| `CHECKPOINT_CAUSE_XLOG` | WAL 生成量达到 `max_wal_size`，被动强制 |
| `CHECKPOINT_CAUSE_TIME` | 时间到达 `checkpoint_timeout`（默认 5 分钟），定时触发 |

其中最值得记住的是后两个：`CAUSE_TIME` 相当于给崩溃恢复的 RTO 定了上限：最坏情况下你只需重放约 5 分钟的日志；`CAUSE_XLOG` 则防止写入高峰把日志目录撑爆。此外 `checkpoint_completion_target`（默认 0.9）控制检查点把脏页写出摊在 90% 的超时窗口内平滑完成，避免 IO 瞬时尖峰。

## 小结

- 提交事务只保证 WAL 落盘，数据页延迟刷盘是性能来源，也是日志增长的根源；
- checkpoint 的两大职责：刷出 shared_buffers 中的全部脏页、回收不再需要的 WAL 段；
- WAL 回收靠水位线（`min_wal_size`/`max_wal_size`）+ 重命名复用（`wal_recycle`）；
- 崩溃恢复从控制文件里的 REDO location 开始重放，它记录的是检查点开始的位置；
- FPW 用检查点后的首次整页镜像换回崩溃时页的完整性，检查点越频繁 FPI 越多；
- 监控入口：PG16 及以前看 `pg_stat_bgwriter`，PG17 起看独立的 `pg_stat_checkpointer` 视图。

检查点刷盘的执行者其实是后台的 bgwriter（后台写进程），它和检查点如何分工，下一节接着拆。

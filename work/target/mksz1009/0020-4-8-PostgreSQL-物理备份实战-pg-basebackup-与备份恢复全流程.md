---
disableNunjucks: true
title: "PostgreSQL 物理备份实战：pg_basebackup 与备份恢复全流程"
date: 2026-11-25 09:38:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 物理备份实战：pg_basebackup 与备份恢复全流程

逻辑备份导出 SQL 与数据，物理备份直接拷贝数据目录，恢复速度更快、配合 WAL 归档可实现任意时间点恢复（PITR），是高可用体系的基石。这一节讲透三件事：底层备份函数 pg_backup_start/pg_backup_stop 的工作机制、排他模式为何在 PG 15 被移除、pg_basebackup 的完整「备份→误删→恢复」实测，最后给出备份工具选型建议。全部操作在 PostgreSQL 16 容器实测。

## 一、底层函数：三步完成在线物理备份

PG 官方提供的最底层方式是一对函数：PG 15 之前叫 pg_start_backup/pg_stop_backup，15 起更名为 pg_backup_start/pg_backup_stop。三步流程：调用 pg_backup_start 进入备份模式（PG 会强制进入全页写模式，防止 8K 数据块写一半宕机造成块折断，再切换 WAL 日志、执行检查点）；然后拷贝数据目录（cp、scp、rsync 或存储快照都行）；最后调用 pg_backup_stop 结束。实测（PG 16）：

```sql
SELECT pg_backup_start('demo_backup', false) AS backup_lsn;
SELECT * FROM pg_backup_stop();
```

```text
 backup_lsn
------------
 0/4000028

    lsn    |                           labelfile
-----------+---------------------------------------------------------------
 0/4000100 | START WAL LOCATION: 0/4000028 (file 000000010000000000000004)+
           | CHECKPOINT LOCATION: 0/4000060                               +
           | BACKUP METHOD: streamed                                      +
           | BACKUP FROM: primary                                         +
           | START TIME: 2026-11-16 17:23:53 UTC                          +
           | LABEL: demo_backup                                           +
           | START TIMELINE: 1                                            +
```

注意一个关键细节：**数据目录里没有生成 backup_label 文件**。这是非排他模式的设计：pg_backup_stop 把标签内容（起始 WAL 位点、检查点位点等，恢复时的回放起点全在这里）作为结果返回，必须由调用者手动保存成文件。

## 二、排他模式之殇：PG 15 为什么要移除它

PG 14 及以前有两种备份模式：排他与非排他。排他模式会把 backup_label 文件直接写进数据目录，灾难就此埋下：备份期间数据库崩溃，恢复时不再从控制文件的检查点位点回放，而是从 backup_label 记录的位点回放。两个后果：一是忘了清理的历史 backup_label 会让崩溃恢复从几天前开始回放，期间积累的一万个 WAL 都要重放，恢复时间暴涨；二是期间 WAL 若被检查点回收，直接报 `could not locate a required checkpoint record` 启动失败。PG 15 干脆移除了排他模式。这不是纸上谈兵，实测两个铁证：

```text
ERROR:  function pg_backup_start(unknown, boolean, boolean) does not exist
-- 三参数签名（含 exclusive 参数）已不存在

ERROR:  function pg_start_backup(unknown) does not exist
-- 旧函数名也已移除
```

控制文件的状态可用 pg_controldata 查看（实测输出 Latest checkpoint location、Database cluster state: in production 等字段）。

## 三、pg_basebackup：官方的「一键三连」

pg_basebackup 把三步流程自动化：自动执行 backup_start、拷贝数据、自动 backup_stop。实测完整闭环，先备份一张表，再删掉它，然后从备份恢复：

```bash
pg_basebackup -D /tmp/bk -Fp -p 5555
ls /tmp/bk    # backup_label、backup_manifest、base、global、pg_wal……24 个文件
```

```sql
DROP TABLE restore_demo;
```

停库、用备份目录替换数据目录、重启：

```bash
pg_ctl -D /tmp/pgdata -m fast stop
rm -rf /tmp/pgdata && cp -a /tmp/bk /tmp/pgdata
pg_ctl -D /tmp/pgdata -l /tmp/pg.log start
```

```text
 id |     note
----+---------------
  1 | precious data
(1 row)
```

被 DROP 的表原样回来了。启动时 pg_ctl 的等待点号明显变多，那是在线备份产生的 backup_label 触发了崩溃恢复回放。另一个实用参数是 `--max-rate`（最大传输速率），限速避免备份占满生产带宽；注意单位写法：`--max-rate=1024`（kB/s）合法，写 `--max-rate=1MB` 会报 `invalid --max-rate unit`。PG 17 起 pg_basebackup 还支持了增量备份，能力进一步补齐。

把底层函数的三步与实测的「备份→误删→恢复」闭环连起来，全流程就是下面这张图：

```mermaid
flowchart TD
    subgraph S1["底层函数：三步完成在线物理备份"]
        A["pg_backup_start：进入备份模式"] --> A1["强制进入全页写模式，防止 8K 数据块写一半宕机造成块折断"]
        A --> A2["切换 WAL 日志、执行检查点"]
        A1 --> B["拷贝数据目录：cp、scp、rsync 或存储快照都行"]
        A2 --> B
        B --> C["pg_backup_stop：结束"]
        C --> C1["返回标签内容：起始 WAL 位点、检查点位点，恢复时的回放起点全在这里"]
        C1 --> C2["非排他模式：必须由调用者手动保存成文件"]
    end
    subgraph S2["pg_basebackup 实战：先备份一张表，再删掉它，然后从备份恢复"]
        D["pg_basebackup：一键三连，自动执行 backup_start、拷贝数据、自动 backup_stop"] --> E["备份落进 /tmp/bk：backup_label、backup_manifest、base、global、pg_wal 等 24 个文件"]
        E --> F["误删：DROP TABLE restore_demo"]
        F --> G["停库：pg_ctl -m fast stop"]
        G --> H["用备份目录替换数据目录"]
        H --> I["重启：在线备份产生的 backup_label 触发了崩溃恢复回放"]
        I --> J["被 DROP 的表原样回来了"]
    end
    C2 -.-> D
```

## 四、一次真实的踩坑实录

实测过程中恰好踩了一个典型坑，值得记录：第一次执行 pg_basebackup 时忘带 `-p 5555`（demo 实例监听 5555），它连到了容器里另一个监听 5432 的实例。备份成功返回，备份的却是「别人家」。拿它恢复数据目录后启动，日志里赫然是 `could not bind IPv4 address "0.0.0.0": Address already in use`。两个教训：备份工具的连接参数必须与目标实例核对；恢复出的实例配置也要确认端口、监听与原实例一致。物理备份备份的是整个数据目录，连配置一起带过来，端口冲突是恢复时最常见的第一只拦路虎。

## 五、备份工具选型：pgBackRest 优先

PG 生态备份工具众多（pgBackRest、Barman、pg_probackup、pg_basebackup、pg_dump 等），比较维度包括：日志归档、差分/增量备份、归档支持、远程备份、S3 对象存储、加密、数据校验、并行备份恢复、压缩、流式与追赶能力。选型建议一句话：**优先选功能最全、生态最好的 pgBackRest**，它瑕不掩瑜，是当前最强大、健壮性最好的选择。但它也有已知限制：在备库上备份依赖 SSH 免密（生产跳板机环境难以接受）；仅支持 8KB 数据块，自定义编译成 16K/32K 块的集群备份时直接报 `page size is 32768 byte must be 8192`（这一限制与前面讲的 `--with-blocksize` 编译项直接相关，改块大小前务必核对备份工具兼容性）。pg_probackup 支持 S3 但对大 segment 支持有限；Barman 的 S3 支持需借助插件。

## 小结

- 物理备份三步走：pg_backup_start（全页写 + 切 WAL + 检查点）→ 拷贝数据目录 → pg_backup_stop；实测返回 labelfile 含 START WAL LOCATION、CHECKPOINT LOCATION 等恢复起点信息。
- 非排他模式下不落 backup_label 文件，标签内容必须手动保存；排他模式因崩溃恢复回放起点错误与 WAL 缺失两大隐患在 PG 15 被移除，实测旧函数名与三参签名均已不存在。
- pg_basebackup 一键完成三步，实测「备份→误删→恢复」闭环成功，数据原样回归；--max-rate 可限速（单位 kB/s），PG 17 起支持增量备份。
- 实测踩坑：pg_basebackup 忘带端口参数会备份到错误实例；恢复出的实例默认端口可能与现有服务冲突，连接参数与配置核对是物理备份的第一课。
- 工具选型优先 pgBackRest：功能与生态最全；注意其 SSH 免密与仅支持 8KB 块的两大限制，改过 blocksize 的集群要提前验证兼容性。

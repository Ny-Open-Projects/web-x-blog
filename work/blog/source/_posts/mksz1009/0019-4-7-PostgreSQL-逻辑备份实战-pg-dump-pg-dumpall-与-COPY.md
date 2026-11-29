---
disableNunjucks: true
title: "PostgreSQL 逻辑备份实战：pg_dump、pg_dumpall 与 COPY"
date: 2026-11-25 09:36:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 逻辑备份实战：pg_dump、pg_dumpall 与 COPY

逻辑备份把数据库对象导出成 SQL 语句或数据文件，工具全是 PG 官方自带：库级的 pg_dump、实例级的 pg_dumpall、高性能导入导出的 COPY，外加处理特殊场景的 pg_dumpbinary。这一节把每个工具的核心用法在容器里实测一遍：备份格式、目录结构、管道迁移、容错行为，全部有真实输出。

先把这批官方自带工具的家族层级画出来，再逐个实测：

```mermaid
flowchart TD
    LB["逻辑备份：把数据库对象导出成 SQL 语句或数据文件"] --> PD["pg_dump：库级备份的主力"]
    LB --> PDA["pg_dumpall：实例级"]
    LB --> CP["COPY：官方高性能加载工具"]
    LB --> PDB["pg_dumpbinary：处理特殊场景"]

    PD --> F1["纯文本 -Fp（默认）：可 vi 打开、按需编辑的 SQL 脚本"]
    PD --> F2["custom -Fc：压缩二进制，pg_restore 精细还原（选表、选对象）"]
    PD --> F3["directory -Fd：目录格式，每表一个文件"]
    PD --> F4["tar -Ft：归档格式，用得不多"]
    F2 --> R1["恢复要用 pg_restore，-l 能列出归档内容"]
    F3 --> R2["表级并行：10 张表最多 10 路并发，单表 200G 依然单并发慢慢备"]
    PD --> PIPE["管道迁移：pg_dump | psql，dump 出来直接灌进新库，全程不落地"]

    PDA --> P1["备份整个实例的所有库"]
    PDA --> P2["选项 -g（--globals-only）只备全局对象：用户、角色、表空间这些「不属于任何库」的东西"]
    P1 --> P3["完整的实例备份套路：先用 pg_dumpall -g 备全局对象，再逐库 pg_dump"]

    CP --> C1["服务端 COPY 与客户端 copy（反斜杠版，文件路径按客户端解析）"]
    CP --> C2["比 INSERT 快得多：减少网络往返、避免逐行重复解析、减少上下文切换、内部走专门优化、降低提交代价"]
    CP --> C3["pg_dump 备份文件的数据段用的正是 COPY"]

    PDB --> D1["超 1GB 大字段导不出来、含零字节类型可能截断：pg_dumpbinary 兜底，配套 pg_restore_binary 恢复"]
```

## 一、pg_dump：库级备份的主力

pg_dump 可备份一个库或部分表，四种格式各有定位：

| 格式 | 选项 | 特点 |
|---|---|---|
| 纯文本 | -Fp（默认） | 可 vi 打开、按需编辑的 SQL 脚本 |
| custom | -Fc | 压缩二进制，pg_restore 精细还原（选表、选对象） |
| directory | -Fd | 目录格式，每表一个文件，配合 -j 表级并行 |
| tar | -Ft | 归档格式，用得不多 |

配套的内容开关：`-a` 只备数据、`-s` 只备结构、`-t` 指定表、`-T` 排除表、`-n` 指定 schema、`-c` 恢复前先清理、`--lock-wait-timeout` 让拿不到锁时主动报错（备份要对表加锁，撞上 DDL 就会卡住）。建一张 10 行的表后实测（PostgreSQL 16 容器）：

```bash
pg_dump -Fp -t t1 -d postgres | head -n 40
```

```text
-- Name: t1; Type: TABLE; Schema: public; Owner: postgres
--
CREATE TABLE public.t1 (
    id integer,
    info text
);

ALTER TABLE public.t1 OWNER TO postgres;
-- Data for Name: t1; Type: TABLE DATA; Schema: public; Owner: postgres
```

纯文本可读可改；结构段是 CREATE TABLE，数据段就是一条 COPY 语句，pg_dump 的数据导出正是借 COPY 的能力。`-a` / `-s` 分别只出数据段和结构段，不再赘述。

## 二、-Fc 与 -Fd：可还原的归档与目录格式

-Fc 压缩归档要用 pg_restore 恢复，`pg_restore -l` 能列出归档内容：

```text
;     dbname: postgres
;     TOC Entries: 7
;     Compression: gzip
;     Format: CUSTOM
;
; Selected TOC Entries:
215; 1259 16384 TABLE public t1 postgres
3408; 0 16384 TABLE DATA public t1 postgres
```

-Fd 目录格式配合 `-j 2` 并行，每张表落一个数据文件外加一份 toc.dat 目录（实测目录内容：`3409.dat.gz` 与 `toc.dat`）。toc.dat 是二进制，用 `pg_restore -l 目录名` 即可查看里面备了哪些表、schema 和权限。注意 -Fd 的并行是**表级并行**：10 张表最多 10 路并发，但如果单表就有 200G，它依然单并发慢慢备，大表加速要靠后文技巧。

## 三、管道迁移：不落地的 pg_dump | psql

-Fp 输出默认到标准输出，配合 Linux 管道可以直接喂给另一个库：

```bash
createdb mydb
pg_dump -d postgres | psql -d mydb
```

实测新库 mydb 里 `SELECT count(*) FROM t1` 返回 10，数据原样到位。这是小数据量迁移和跨版本升级的经典姿势：dump 出来直接管道灌进新库，全程不落地。

## 四、pg_dumpall：实例级与全局对象

pg_dumpall 备份整个实例的所有库；更常用的是 `-g`（--globals-only），只备全局对象，用户、角色、表空间这些「不属于任何库」的东西：

```bash
pg_dumpall -g | head -n 12
```

```text
-- PostgreSQL database cluster dump
--
SET default_transaction_read_only = off;
SET client_encoding = 'UTF8';
```

输出里能看到 CREATE ROLE 等语句。完整的实例备份套路：先用 pg_dumpall -g 备全局对象，再逐库 pg_dump。

## 五、COPY：官方高性能加载工具

COPY 分服务端 COPY 与客户端 \copy（反斜杠版，文件路径按客户端解析）。导出、指定分隔符、再导回来（实测）：

```sql
COPY (SELECT * FROM t1 WHERE id < 5) TO '/tmp/t1.csv' WITH (FORMAT csv, HEADER true);
COPY (SELECT id, info FROM t1 WHERE id <= 2) TO '/tmp/t1_sep.csv' WITH (FORMAT csv, DELIMITER '|', HEADER true);
COPY t2 FROM '/tmp/t1.csv' WITH (FORMAT csv, HEADER true);
```

```text
id,info
1,c4ca4238a0b923820dcc509a6f75849b
2,c81e728d9d4c2f636f067f89cc14862c
...
id|info
1|c4ca4238a0b923820dcc509a6f75849b
2|c81e728d9d4c2f636f067f89cc14862c

 rows_imported
---------------
             4
```

COPY 比 INSERT（哪怕多值批量 INSERT）快得多：减少网络往返、避免逐行重复解析、减少上下文切换、内部走专门优化、降低提交代价。默认分隔符是制表符，FORMAT csv 与 DELIMITER 可按需组合。pg_dump 备份文件的数据段用的正是它。

## 六、PG 17 的 COPY 容错：一条脏数据不再毁掉一千万行

PG 17 之前，COPY 导入遇到脏数据会整体失败，实测插入一个类型不兼容的「xx」：

```text
ERROR:  invalid input syntax for type integer: "xx"
CONTEXT:  COPY bad_t, line 2, column id: "xx"

 visible_rows
--------------
            0
```

三行数据一行报错，结果可见行数为 0。导一千万行在第 999 万行碰到脏数据，前面全部变成死元组还得 VACUUM 清理，十分抓狂。PG 17 借鉴 Greenplum 的 rejection limit 思路，给 COPY 加了 ON_ERROR 选项（配合 LOG_VERBOSITY 控制报错输出格式）：指定后跳过不兼容的行继续导入，输出 `Skipping row due to data type incompatibility` 提示，并通过统计字段（如 tuples_skipped）告诉你跳过了几行。大批量导数场景的易用性质变。

## 七、加速与兜底：pg_copydb、快照导出与 pg_dumpbinary

单表 200G 时 -Fd 帮不上忙，两条路：其一，**pg_copydb** 工具以目录格式并行备份、并行恢复，还支持克隆、fork follow 回放变更、stream dump，底层就是封装 pg_dump/pg_restore 的能力（GitHub 3k+ star）；其二，**pg_export_snapshot** 快照机制，pg_dump 并行时靠它保证各 worker 看到一致数据，就像拍一张照片再复刻给协作方。这个快照也可以手动借用：开 REPEATABLE READ 事务导出快照，多开几个事务分别 COPY 大表的不同分段，再用 pg_dump 的 --snapshot 与 --exclude-table 把大表排除在外，伪并行地绕开单表单并发的限制。另外，pg_dump 有硬限制：超过 1GB 的大字段值导不出来，内部含零字节的自定义类型可能截断丢数据，这类场景用社区工具 pg_dumpbinary 兜底，配套 pg_restore_binary 恢复。

## 小结

- pg_dump 四格式：-Fp 可编辑文本、-Fc 压缩归档（pg_restore -l 查目录）、-Fd 目录格式配 -j 表级并行、-Ft 少用；-a/-s/-t/-T/-n 按需裁剪。
- 管道姿势 pg_dump | psql 实测 10 行数据原样落进新库，小量迁移与升级不落地直达。
- pg_dumpall -g 实测导出全局对象，实例备份 = 全局 + 逐库。
- COPY 实测导出 csv（含 DELIMITER 定制）与导入回读；速度优势来自省网络往返、免重复解析、专门优化与更低提交代价；PG 17 起 ON_ERROR 容忍脏数据，不再一行废一千万行。
- 大表加速三板斧：pg_copydb 并行克隆、pg_export_snapshot 伪并行分段导出；超 1GB 大字段与零字节类型用 pg_dumpbinary 兜底。

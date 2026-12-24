---
disableNunjucks: true
title: "PostgreSQL 实例与集群：搞懂集簇、模板库与表空间"
date: 2026-11-25 09:42:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 实例与集群：搞懂集簇、模板库与表空间

在 PostgreSQL 的世界里，「cluster」这个词出场率极高，但它恰恰是最容易让初学者混淆的概念：它有时指数据组织层级里的「集簇」，有时又指主从高可用架构里的「集群」。下面把这两个概念一次掰开讲清，同时顺带解决三个日常高频问题：为什么 PostgreSQL 的两个库之间不能直接互查、template0 和 template1 到底有什么区别、以及表空间（tablespace）能帮你做什么。所有命令和输出都基于 Docker 里的 PostgreSQL 16 实测跑通，读者可以照着敲一遍。

## 集簇：PostgreSQL 的顶层容器

先建立一张总览图。在 PostgreSQL 中，一个「数据库集簇」（database cluster）是最高层级的容器，它对应一个完整的数据目录（由 initdb 初始化出来的那一套文件）。一个集簇里可以放多个数据库（database），每个数据库里又有表、索引、视图、函数、序列、触发器等对象；在数据库与表之间，还夹着表空间（tablespace）和模式（schema）两层。

```mermaid
graph TD
    A[Database Cluster 集簇] --> B[mydb]
    A --> C[postgres]
    A --> D[template0 / template1]
    B --> E[Tablespace 表空间]
    B --> F[Schema 模式]
    F --> G[Table 表]
    F --> H[Index 索引]
    F --> I[View / Function / Sequence / Trigger]
```

这张图在讲数据从上到下的组织方式：集簇包住数据库，数据库再包住各种对象。关键结论是：「实例」指的是运行中的进程加上它挂载的数据目录（配置文件、WAL、数据文件等），「集簇」指的是这一套数据本身的逻辑划分；日常口语里说「PG 实例」「PG 集群」时，大家往往指同一件事，不必咬文嚼字，但在谈论主从复制的高可用「集群」时（多个实例协同工作），要能区分那是一层更大的架构，属于后续流复制章节的内容。

## 库与库之间是严格隔离的

集簇这张图还有个隐藏含义：**数据库是权限和访问的硬边界**。很多从 MySQL 转过来的同学会下意识写出「库名.表名」的跨库查询，在 PostgreSQL 里会直接被拒绝。实测一下：

```sql
-- 在 postgres 库里，试图访问 mydb 库的 public.t2
SELECT * FROM mydb.public.t2;
```

```text
ERROR:  cross-database references are not implemented: "mydb.public.t2"
LINE 1: SELECT * FROM mydb.public.t2;
```

这个报错说明跨库引用在 PostgreSQL 内核层面就没有实现。如果确实需要跨库取数，官方给的两条路是：

```mermaid
graph LR
    S[当前库 Session] -->|dblink 扩展| T[另一个 PostgreSQL 库]
    S -->|postgres_fdw| U[远端 PostgreSQL 实例]
    S -->|mysql_fdw| V[MySQL]
    S -->|oracle_fdw| W[Oracle]
    S -->|file_fdw| X[文本文件 映射成表]
```

dblink 适合在同集簇内做点对点查询；FDW（Foreign Data Wrapper，外部数据包装器）则更强大：它把「外部数据源」抽象成一张本地表，从 MySQL、Oracle 到日志文件都能映射进来，让 SQL 直接在数据库端完成跨源计算，减少应用层的数据搬运和数据孤岛。

## 模板数据库：CREATE DATABASE 的「复制粘贴」底稿

`\l` 列出数据库时，除了你自己的库，总能看到 `template0` 和 `template1` 两个「模板数据库」。它们的作用是：**每次 `CREATE DATABASE`，PostgreSQL 实际上是把某个模板库整份克隆一份**，默认以 template1 为底稿。所以你在 template1 里放什么东西，之后新建的库里就有什么东西。

实测验证。先在 template1 里建一张表：

```sql
\connect template1
CREATE TABLE demo_in_template (id int);
INSERT INTO demo_in_template VALUES (100);

\connect postgres
CREATE DATABASE mydb2;
```

然后切到新库 mydb2 查看它长什么样：

```sql
\connect mydb2
\dt
SELECT * FROM demo_in_template;
```

```text
              List of relations
 Schema |       Name       | Type  |  Owner
--------+------------------+-------+----------
 public | demo_in_template | table | postgres

 id
-----
 100
```

就像复制粘贴：原件（template1）里有什么，复制品（mydb2）里就有什么。这个机制还衍生出一个非常实用的技巧，可以**快速 fork 一个已有数据库**：

```sql
-- 在 mydb 里补一张表
\connect mydb
CREATE TABLE t3 (name text);
INSERT INTO t3 VALUES ('hello');

-- 把整个 mydb 当作模板克隆出新库 mytest
\connect postgres
CREATE DATABASE mytest TEMPLATE mydb;

\connect mytest
\dt
SELECT * FROM t2 ORDER BY id;
SELECT * FROM t3;
```

```text
        List of relations
 Schema | Name | Type  |  Owner
--------+------+-------+----------
 public | t2   | table | postgres
 public | t3   | table | postgres

 id
----
  1
  2
  3

 name
-------
 hello
```

无需导出导入，一条 `CREATE DATABASE ... TEMPLATE ...` 就完成整库克隆（克隆时模板库不能有其他连接在写入）。

至于 template0，它是比 template1 更「原始」的备份底稿：template1 允许用户往里放对象，而 template0 永远保持纯净。它的典型用途发生在排序规则（collation，即字符串的排序与比较规则）不一致时。实测先看报错：

```sql
CREATE DATABASE mydb3_lc LC_COLLATE = 'C';
```

```text
ERROR:  new collation (C) is incompatible with the collation of the template database (en_US.utf8)
HINT:  Use the same collation as in the template database, or use template0 as template.
```

因为 template1 已经被初始化成 en_US.utf8，与 C 排序规则不兼容；此时必须指定纯净的 template0：

```sql
CREATE DATABASE mydb3 LC_COLLATE = 'C' TEMPLATE template0;
```

```text
CREATE DATABASE
```

用 `\l` 确认一下各库的 Collate 列：

```text
   Name    |  Owner   | Encoding | Locale Provider |  Collate   |   Ctype
-----------+----------+----------+-----------------+------------+------------
 mydb      | postgres | UTF8     | libc            | en_US.utf8 | en_US.utf8
 mydb2     | postgres | UTF8     | libc            | en_US.utf8 | en_US.utf8
 mydb3     | postgres | UTF8     | libc            | C          | en_US.utf8
 postgres  | postgres | UTF8     | libc            | en_US.utf8 | en_US.utf8
 template0 | postgres | UTF8     | libc            | en_US.utf8 | en_US.utf8
 template1 | postgres | UTF8     | libc            | en_US.utf8 | en_US.utf8
```

为什么有人刻意要 C 排序规则？因为各语言的排序规则五花八门，而 C 规则最朴素，直接按 Unicode 码位比较。它带来的实际收益是：像 `LIKE 'ABC%'` 这类前缀模糊查询也能走索引（非 C 排序规则下默认 B-tree 索引对 LIKE 不生效），这一点在索引章节还会展开。

## 表空间：把数据放到你想放的磁盘上

表空间（tablespace）解决的是「数据文件放哪里」的问题，可以类比 Windows 的 C 盘、D 盘：默认所有数据都落在数据目录，但你可以指定一个目录作为新的存储位置。实测流程分三步。

第一步，在容器里准备一个目录并创建表空间：

```bash
mkdir -p /var/lib/postgresql/myspc
```

```sql
\connect mydb
CREATE TABLESPACE myspc LOCATION '/var/lib/postgresql/myspc';
\db
```

```text
                List of tablespaces
    Name    |  Owner   |         Location
------------+----------+---------------------------
 myspc      | postgres | /var/lib/postgresql/myspc
 pg_default | postgres |
 pg_global  | postgres |
```

`\db` 显示出了三个表空间：`pg_default`（存放所有普通库的对象，对应数据目录下的 base 子目录）、`pg_global`（存放集簇级共享对象）以及新建的 `myspc`。

第二步，把一张表显式放进这个表空间，验证可用：

```sql
CREATE TABLE hot_t (id int) TABLESPACE myspc;
INSERT INTO hot_t VALUES (10), (20);
SELECT * FROM hot_t;
```

```text
 id
----
 10
 20
```

第三步，看物理层面发生了什么。PostgreSQL 并不直接把文件写进指定目录，而是先建一层以版本号为名的子目录，再往下按「数据库 OID」分目录、按「对象 relfilenode」放文件（PostgreSQL 内部用 OID，即对象标识符，这个整数来标识一切对象，`pg_database` 里每个库都有一个）：

```text
/var/lib/postgresql/myspc/
└── PG_16_202307071/          -- PG 16 的版本目录
    └── 16384/                -- mydb 的 OID
        └── 16400             -- hot_t 的 relfilenode，就是数据文件
```

同时，数据目录下的 `pg_tblspc/` 里会留下一个软链接把「表空间 OID」指回真实位置，这就是 PostgreSQL 接入外部目录的方式：

```text
pg_tblspc/16399 -> /var/lib/postgresql/myspc
```

对应到系统表查询，OID 与名字可以互相反查：

```sql
SELECT oid, spcname FROM pg_tablespace;
SELECT relname, relfilenode FROM pg_class WHERE relname = 'hot_t';
```

```text
  oid  |  spcname
-------+------------
  1663 | pg_default
  1664 | pg_global
 16399 | myspc

 relname | relfilenode
---------+-------------
 hot_t   |       16400
```

`pg_class`（存放所有对象元信息的系统目录）里的 relfilenode 16400，正好等于磁盘上的文件名 16400，逻辑视图与物理文件就这样对上了。顺带一提，不确定某个数字 OID 对应什么对象时，也可以用 contrib 里的 `oid2name` 小工具直接查。

表空间最经典的应用是**冷热分离**：在大容量慢速磁盘上建一个慢表空间，放历史归档表和低频访问的索引；在 NVMe SSD 上建快表空间，放高频热表。既省成本，又不拖累热点查询。唯一要注意的是：PostgreSQL 不会主动限制单个库的用量，数据能写多少受限于表空间所在文件系统的容量：盘只有 40GB，库就最多 40GB。

## 小结

- 集簇（database cluster）是 PostgreSQL 的顶层容器，对应一个数据目录，里面装着多个 database；「实例」强调运行中的进程与配置，「集群」在高可用语境下指多实例主从架构，三者不要混为一谈。
- 数据库之间严格隔离，跨库查询会报 `cross-database references are not implemented`；跨库取数要走 dblink 或各类 FDW 扩展。
- `CREATE DATABASE` 的本质是克隆模板库：template1 可放自定义对象作为底稿，template0 保持纯净，用于排序规则不一致（如 `LC_COLLATE='C'`）的场景；`TEMPLATE <已有库>` 还能一键 fork 整库。
- 表空间把存储位置从数据目录解放出来，物理上通过 pg_tblspc 软链接加 PG 版本目录再加数据库 OID 目录组织文件；用它做冷热分离是生产环境的常见做法。
- PostgreSQL 用 OID 统一标识对象，`pg_database`、`pg_class`、`pg_tablespace` 等系统目录是逻辑名字与物理文件之间的桥梁。

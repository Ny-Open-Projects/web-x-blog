---
disableNunjucks: true
title: "PostgreSQL ACID 详解：四个字母各靠什么兑现"
date: 2026-11-25 09:58:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL ACID 详解：四个字母各靠什么兑现

从这一章开始进入 PostgreSQL 的事务世界。ACID 是数据库事务的四大特性：原子性、一致性、隔离性、持久性，它是「并发访问下数据不坏不丢」这一承诺的书面表达。这里不背概念：每一性都配一段在 PostgreSQL 16 容器里实测的 SQL，让你亲眼看到原子性怎么「全做或全不做」、保存点怎么局部回滚、约束怎么守住一致性；同时讲清一个生产红线：子事务（savepoint）为什么非必要不使用，以及 PG 用哪些机制逐一兑现这四个字母。

## 一、ACID 四个字母各代表什么

```mermaid
mindmap
  root((ACID))
    A 原子性 Atomicity
      事务内操作 全做或全不做
      出错回滚到事务开始前
      WAL 事务日志
      CLOG 提交日志
    C 一致性 Consistency
      事务前后完整性不被破坏
      数据类型
      约束
      触发器
    I 隔离性 Isolation
      并发事务互不干扰
      MVCC
      行锁 表锁
      隔离级别与 SSI
    D 持久性 Durability
      提交后断电也不丢
      fsync 刷盘
      checkpoint
      同步复制
```

一句话概括：**原子性**保证事务是「不可再分」的最小单位，begin 里的两条 insert，绝不允许一条成功一条失败；出错时一切回滚，就像事务从未发生过。**一致性**保证事务开始前后，数据的完整性没有被破坏，写入的数据必须满足所有约束、触发器等规则。**隔离性**允许多个事务并发执行，同时防止交叉执行导致数据不一致。**持久性**保证提交成功的数据，断电重启也不会丢。

## 二、原子性：要么全做，要么全不做

先验证最基本的全或无（实测）：

```sql
BEGIN;
INSERT INTO t_acid VALUES (1, 'a');
INSERT INTO t_acid VALUES (2, 'b');
ROLLBACK;
SELECT count(*) AS rows_after_rollback FROM t_acid;
--  rows_after_rollback：0
```

两条 insert 都已执行，一个 ROLLBACK 之后一行不剩，这就是原子性。

### 保存点：事务内部的「局部撤销」

原子性并不排斥更细粒度的控制。SAVEPOINT（保存点）可以在事务内部立一个锚，出错时只回滚到锚点。实测一次真实的主键冲突：

```sql
BEGIN;
INSERT INTO t_acid VALUES (99, 'keep');
SAVEPOINT a;
INSERT INTO t_acid VALUES (99, 'dup');
-- ERROR:  duplicate key value violates unique constraint "t_acid_pkey"
ROLLBACK TO SAVEPOINT a;
SELECT id, val FROM t_acid ORDER BY id;
--  1 | x
--  2 | y
-- 99 | keep        ← 保存点之前的 99 保留，出错的 dup 撤销

SAVEPOINT b;
INSERT INTO t_acid VALUES (99, 'dup2');   -- 再次报错
ROLLBACK;                                  -- 整个事务回滚
SELECT id, val FROM t_acid ORDER BY id;    -- 99 也消失了
```

这就是 PG 的**子事务**机制：每个 SAVEPOINT 相当于把当前事务拆出一个更小的单元，但外层事务的整体性不变，最后那个 ROLLBACK 连同 99 一起撤掉，事务依然「要么全做、要么全不做」。

### ON_ERROR_ROLLBACK：错误不必杀死整个事务

psql 有个易被忽略的参数。先看默认行为：事务里某条语句报错后，后续命令全部被拒：

```sql
BEGIN;
INSERT INTO t_acid VALUES (1, 'x');
SELECT 1/0;
-- ERROR:  division by zero
INSERT INTO t_acid VALUES (2, 'y');
-- ERROR:  current transaction is aborted, commands ignored until end of transaction block
ROLLBACK;
SELECT count(*) FROM t_acid;   -- 0
```

而设置 `\set ON_ERROR_ROLLBACK on` 后再跑同样的脚本：

```sql
BEGIN;
INSERT INTO t_acid VALUES (1, 'x');
SELECT 1/0;                                -- 报错，但不致命
INSERT INTO t_acid VALUES (2, 'y');        -- 正常执行
COMMIT;
SELECT id, val FROM t_acid ORDER BY id;
--  1 | x
--  2 | y
```

原理：ON_ERROR_ROLLBACK 会在**每条命令执行前自动打一个保存点**，报错只回滚到该保存点，效果等同于手动 SAVEPOINT。JDBC 的 autosave 参数也是同一套机制。理解了这一点，下面这条生产红线就好懂了。

### 子事务的代价：非必要不使用

每个 SAVEPOINT 都要分配一个**子事务 ID**，而事务 ID 是有限资源，子事务消耗事务号的速度成倍加快；更关键的是，一个事务内子事务**超过 64 个**就会发生 suboverflow，子事务父子关系只能落到 pg_subtrans（一块 SLRU 缓存）里，可见性判断每次都要多一层磁盘查找，性能急剧下降。结论：能不用就不用，确需批量容错时，优先考虑拆分事务或应用层处理。

## 三、一致性：约束是第一道防线

一致性的兑现主要靠数据类型、约束与触发器。实测 CHECK 约束：

```sql
CREATE TABLE t_chk (id int CHECK (id > 0), val text);
INSERT INTO t_chk VALUES (-1, 'bad');
-- ERROR:  new row for relation "t_chk" violates check constraint "t_chk_id_check"
SELECT count(*) AS rows_in_t_chk FROM t_chk;   -- 0
```

违反 CHECK 的行连门都进不来，无论多少并发、多少次重试，表里的数据永远满足定义的规则。主键、外键、唯一约束、触发器同理，它们在事务边界上把关，这就是「事务前后完整性不被破坏」的落地形式。

## 四、隔离性：并发的护栏

隔离性让多个事务并发执行而互不腐蚀：一个事务的中间状态对别人不可见。PostgreSQL 提供四个隔离级别（读未提交、读已提交、可重复读、串行化），其中**读未提交名存实亡**：语法上可以 `BEGIN TRANSACTION ISOLATION LEVEL READ UNCOMMITTED`，实际行为与 READ COMMITTED 完全一致（5-8 节的双会话实验验证过快照机制，原因不难记起：脏读被 MVCC 的可见性规则从根本上禁止了）。各隔离级别对应哪些并发异常、如何选择，后续事务章节展开。

## 五、持久性：断电也不丢

提交成功 = 承诺兑现。PostgreSQL 的持久性由这样一串机制层层保证：**WAL** 先行落盘（事务提交只需保证日志 fsync，5-4 节已验证）；**checkpoint** 周期性把脏页全部刷盘，收窄崩溃恢复范围（5-5 节）；流复制场景下还有**同步复制**，主库提交前等待备库收到 WAL，把「单机断电不丢」升级为「单点故障不丢」。两个关键参数的默认值（实测）：

```text
synchronous_commit = on        -- 提交时等待 WAL 刷盘
wal_sync_method    = fdatasync  -- 落盘的同步方式
```

## 六、一张表总结：PG 如何逐一兑现 ACID

| 特性 | 兑现机制 |
|---|---|
| A 原子性 | 事务日志（WAL）+ CLOG；崩溃恢复后要么完整重做、要么完整回滚；savepoint 子事务提供事务内局部回滚 |
| C 一致性 | 数据类型、约束（CHECK/PK/FK/UNIQUE）、触发器，配合回滚机制 |
| I 隔离性 | MVCC 多版本、行级锁/表级锁、隔离级别与 SSI、快照 |
| D 持久性 | WAL 与 fsync、checkpoint 全量落盘、流复制同步复制 |

## 小结

- 原子性 = 全做或全不做，实测 ROLLBACK 让两条 insert 无影无踪；
- SAVEPOINT 子事务支持事务内局部回滚，ON_ERROR_ROLLBACK/JDBC autosave 本质是「每条语句前自动打保存点」；
- 生产红线：子事务每个都消耗事务 ID，单事务超 64 个即 suboverflow，pg_subtrans 查找拖垮性能，非必要不使用；
- 一致性靠约束与触发器在事务边界把关，坏数据进不了表；
- READ UNCOMMITTED 在 PG 中等效于 READ COMMITTED，脏读被 MVCC 从机制上禁止；
- 持久性 = WAL fsync + checkpoint + 同步复制，三道保险。

ACID 的四根支柱已经立起，但「隔离」到底隔到什么程度、每种级别各放过哪些异常，值得单独一章，下一节就进入事务隔离级别与典型异常案例。

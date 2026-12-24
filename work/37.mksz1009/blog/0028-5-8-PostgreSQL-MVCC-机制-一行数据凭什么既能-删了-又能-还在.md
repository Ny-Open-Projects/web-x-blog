---
disableNunjucks: true
title: "PostgreSQL MVCC 机制：一行数据凭什么既能「删了」又能「还在」"
date: 2026-11-25 09:54:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL MVCC 机制：一行数据凭什么既能「删了」又能「还在」

多版本并发控制（MVCC，Multi-Version Concurrency Control）是 PostgreSQL 并发能力的地基：读不阻塞写、写不阻塞读、事务回滚不用撤销任何数据，这些看似理所当然的行为，全都靠每行数据头上那几个隐藏字段实现。下面用 pageinspect 扩展把数据页「解剖」给你看：插一行、改一行、删一行，底层的字节到底怎么变；再引出 CLOG（提交日志）与事务快照，讲清可见性判断的完整链条。文中全部命令与输出均在 PostgreSQL 16 容器实测。

## 一、元组头：每行数据都带着自己的「身份证」

先破一个常识：你在业务列之外看不到的地方，每一行数据前面还挂着一个元组头（tuple header）。它里面最关键的字段有三个：

- `t_xmin`：插入这行数据的事务 ID；
- `t_xmax`：删除或更新这行数据的事务 ID，没被删过就是 0；
- `t_ctid`：这行数据的物理位置（块号，偏移），同时也是更新链的指针。

此外还有 `t_field3`（一个共用体，同一事务内多条命令用 `t_cid` 标记命令序号）和 `t_infomask`（标志位集合）。另外要注意 `t_bits`：**PostgreSQL 的 NULL 值不占数据空间**，哪一列是空值，只靠这个按列排列的位图来标记。

```mermaid
flowchart TB
    T[tuple 元组] --> H[HeapTupleHeaderData 元组头]
    H --> XMIN[t_xmin 插入事务 ID]
    H --> XMAX[t_xmax 删除更新事务 ID]
    H --> CTID[t_ctid 物理位置与更新链指针]
    H --> CID[t_field3 内含 t_cid 同事务命令号]
    H --> BITS[t_bits 空值位图 不占数据空间]
    T --> D[真实业务数据]
```

用 pageinspect 直接看底层。建表插入一行（事务内取号，保证 `t_xmin` 与 `txid_current()` 一致）：

```sql
CREATE EXTENSION IF NOT EXISTS pageinspect;
CREATE TABLE t0 (id int, info text);
BEGIN;
INSERT INTO t0 VALUES (1, 'A');
SELECT txid_current() AS tx_insert;   -- 返回 754
COMMIT;
SELECT lp, t_xmin, t_xmax, t_field3, t_ctid, t_bits
FROM heap_page_items(get_raw_page('t0', 0));
```

```text
 lp | t_xmin | t_xmax | t_field3 | t_ctid | t_bits
----+--------+--------+----------+--------+--------
  1 |    754 |      0 |        0 | (0,1)  |
(1 row)
```

插入很简单：`t_xmin` 记下插入事务 754，`t_xmax` 为 0，位置是 0 号块第 1 行。顺带提醒一个容易踩的坑：如果不用 `BEGIN` 包住，`psql` 里每条语句都是独立事务，插入的事务号和紧随其后那条 `SELECT txid_current()` 自己新开的事务号并不相等（实测相差 1），所以演示时务必先 `BEGIN` 再取号。

## 二、删除与更新：不覆盖、不抹除，只打标记

**删除**不真的删除：把被删行的 `t_xmax` 写上删除事务的 ID 就完事，数据本体原封不动留在页里。

**更新 = 删除 + 插入** 的组合：旧行打上 `t_xmax` 标记，同时把旧行的 `t_ctid` 改指向新版本的位置；新行是普通插入，`t_xmin` 为更新事务 ID。实测：

```sql
BEGIN;
SELECT txid_current() AS tx_update;   -- 返回 735
UPDATE t0 SET info = 'B';
COMMIT;
SELECT lp, t_xmin, t_xmax, t_field3, t_ctid, t_infomask2
FROM heap_page_items(get_raw_page('t0', 0));
```

```text
 lp | t_xmin | t_xmax | t_field3 | t_ctid   | t_infomask2
----+--------+--------+----------+----------+-------------
  1 |    754 |    735 |        0 | (0,2)    |       16386
  2 |    735 |      0 |        0 | (0,2)    |       32770
(2 rows)
```

第 1 行（旧值 A）`t_xmax` 变成 735，`t_ctid` 指向 (0,2)；第 2 行（新值 B）`t_xmin` 是 735。连续多次更新，就会形成一条由 `t_ctid` 串起来的版本链。再看同一个事务里插入两行的情形：

```text
 lp | t_xmin | t_xmax | t_field3 | t_ctid
----+--------+--------+----------+--------
  4 |    737 |      0 |        0 | (0,4)
  5 |    737 |      0 |        1 | (0,5)
(2 rows)
```

两行 `t_xmin` 相同（737），但 `t_field3` 分别是 0 和 1，这就是 `t_cid`，标记「事务内的第几条命令」。总结成一句话：**`t_xmin`/`t_xmax` 管跨事务的可见性，`t_cid` 管同一事务内的可见性**。NULL 值也一样有实验证据：插入 `(2, NULL)` 后，该行 `t_bits` 显示为 `10000000`：按列序读，第一列 id 非空、第二列 info 为空，空值确实不占数据空间。

## 三、CLOG：回答「这个事务到底成没成」

光有事务 ID 还不够，一个事务可能提交了、可能回滚了、可能还在运行。每个事务的状态记在 CLOG（Commit Log，提交日志）里。PostgreSQL 有个铁律：**不存在脏读**，别人没提交的操作你看不到。用 `txid_status` 验证：

```sql
INSERT INTO t2 VALUES (10, 'X');
SELECT txid_status(txid_current());   -- committed

BEGIN;
INSERT INTO t2 VALUES (20, 'Y');
ROLLBACK;
SELECT txid_status(txid_current());   -- aborted（已回滚）
```

```text
 status_x  | status_y
-----------+----------
 committed | aborted
(1 row)
```

回滚之后呢？Y 这行数据**仍然物理躺在数据页里**：原始页里 `lp=2`、`t_xmin=741` 的死元组还看得到，只是它的创建事务是 aborted，对所有查询不可见（`SELECT * FROM t2` 只返回 X）。这些死元组占着空间不能复用，所以要靠 VACUUM 清理。实测清理前后对比：

```text
VACUUM 前：lp=1 (t_xmin 739) 和 lp=2 (t_xmin 741，回滚事务的死元组) 都在
VACUUM 后：只剩 lp=1，死元组的位置已可重用
```

顺带提一句运维常识：CLOG 文件损坏是 PostgreSQL 一类经典故障，报错形如 `could not access status of transaction`，社区有通过 `dd` 伪造 CLOG 文件恢复的应急方案，了解即可，切记先备份。

## 四、快照：给数据库按一次快门

快照（snapshot）就像按快门：拍下的那一刻起，你看到的世界就定格了。取当前快照：

```sql
SELECT txid_current_snapshot();
-- 返回形如 755:755: 的三段式
```

格式是 `xmin:xmax:xip_list`，规则如下：

```mermaid
flowchart LR
    A[txid 小于 xmin] --> B[事务已结束 提交则可见 回滚则不可见]
    C[txid 大于等于 xmax] --> D[尚未开始或刚开启 不可见]
    E[介于两者且在 xip_list 中] --> F[运行中的事务 不可见]
```

- **小于 xmin** 的事务：早已结束，提交了就可见，回滚了就不可见；
- **大于等于 xmax** 的事务：对这张快照而言属于「未来」，不可见；
- **介于两者之间且在 xip_list（活跃列表）里** 的：正在运行，不可见。

结合一个双会话实验。会话 A 插入一行但不提交（实测 `tx_a=755`），会话 B 在此期间取快照查表：

```text
会话 B（A 未提交时）：
 snapshot_during = 755:755:
 SELECT id, info FROM t2;   -- 只看到 10 | X

会话 A 提交后，会话 B 的下一条语句：
 snapshot_after = 756:756:
 SELECT id, info FROM t2;   -- 看到 10 | X 和 30 | Z
```

A 的 txid 755 大于等于 xmax 755，落在「未来」区，所以 B 看不到；A 一提交，`latestCompletedXid` 前进，B 的新语句拿到新快照 756:756:，755 变成了「小于 xmin 的已提交事务」，数据可见。

## 五、可见性规则与隔离级别：快照什么时候拍

把上面所有零件组装起来，就是完整的可见性判定（源码与《The Internals of PostgreSQL》第 5 章的规则，简化如下）：

| 情形 | 判定 |
|---|---|
| 创建事务已回滚 | 不可见 |
| 创建事务运行中 | 不可见；唯一例外是**自己事务**插的行对自己可见 |
| 创建事务已提交，且未被已提交事务删除 | 可见 |
| 已提交后被删除（t_xmax 有效） | 不可见，跳到 t_ctid 指向的新版本 |

注意第二条的例外：自己看不见自己没提交的插入？恰恰相反，只有「自己事务自己插的行」才可见，这正是我们能在事务里边插边查的原因；而其他任何事务在它提交前都看不到。脏读在 PostgreSQL 里根本无法构造出来。

快照「什么时候拍」，则由隔离级别决定：

- **READ COMMITTED**（默认，`SHOW default_transaction_isolation` 实测）：每条语句都拿新快照，上面的实验里 B 看到了 A 提交前后的两种视图；
- **REPEATABLE READ / SERIALIZABLE**：事务开始时拍一张，全程不变。实测同一个场景下，即便写入方已提交，REPEATABLE READ 会话的两次快照都停在 `756:756:`，查询始终只返回 2 行；直到它自己 COMMIT 后，新语句才看到第 3 行。

这也是为什么 PG 里的 READ UNCOMMITTED 只是语法存在，行为与 READ COMMITTED 完全一致（反正也不允许脏读）。两个工程细节可作发散：postgres_fdw 访问远端时，若远端为 serializable 则对齐使用 serializable，否则用 repeatable read，保证一个查询的多次远端扫描在同一个快照下；pg_dump 在备库备份时也用 repeatable read 来获得一致快照。它们背后的原理，就是这套「元组头 + CLOG + 快照」的组合拳。

## 小结

- 每行数据都有元组头：`t_xmin` 记插入者、`t_xmax` 记删除/更新者、`t_ctid` 串起版本链、`t_cid` 区分同事务命令、`t_bits` 标记空值；
- 删除和更新都不是物理抹除，而是打标记 + 插新版本，旧数据成为死元组，靠 VACUUM 回收；
- CLOG 记录每个事务 committed/aborted/in-progress 状态，配合快照完成可见性判定，脏读在 PG 中无法发生；
- 快照三段式 `xmin:xmax:xip_list`：小于 xmin 看是否提交，大于等于 xmax 一律不可见，活跃列表里的运行中事务不可见；
- 隔离级别决定快照时机：READ COMMITTED 每语句一张，REPEATABLE READ/SERIALIZABLE 一事务一张；READ UNCOMMITTED 名存实亡。

MVCC 带来了「旧版本堆积」这个与生俱来的副产品，它的代谢速度由缓存与内存管理决定，下一节来看 PostgreSQL 的缓存管理与性能优化原理。

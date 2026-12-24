---
disableNunjucks: true
title: "PostgreSQL 锁体系全景：从八级表锁到一行数据头上的行锁"
date: 2026-11-25 10:02:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 锁体系全景：从八级表锁到一行数据头上的行锁

MVCC 解决了「读不阻塞写」，但冲突并没有消失，它被压缩到了更精确的粒度上，剩下的冲突就靠锁体系来裁决。PostgreSQL 的锁分四层：表级锁（8 种模式）、行级锁（存在元组头上）、轻量级锁（保护内存结构）和自旋锁（保护临界区）。下面把每一层都摸一遍：八级锁的冲突矩阵怎么读、CREATE INDEX 为什么会被一条未提交的 INSERT 卡住、锁等待队列的「公平」为什么反而会放大阻塞、以及一个载入案例库的经典事故：old_snapshot_threshold 把 CPU 打满。全部实验在 PostgreSQL 16 容器中完成。

## 一、表级锁：八级锁与冲突矩阵

表级锁按源码定义从 1 到 8 编号，强度递增。记住每级对应的典型操作，冲突关系可以从矩阵推出来：

| 级别 | 锁模式 | 典型操作 | 冲突要点 |
|---|---|---|---|
| 1 | ACCESS SHARE | SELECT | 与所有写操作兼容，最弱的"读锁" |
| 2 | ROW SHARE | SELECT FOR UPDATE/SHARE | |
| 3 | ROW EXCLUSIVE | INSERT、UPDATE、DELETE | 彼此兼容；与 4 级及以上冲突 |
| 4 | SHARE UPDATE EXCLUSIVE | VACUUM、ANALYZE、CREATE INDEX CONCURRENTLY | **自斥**：同表同时只能有一个 |
| 5 | SHARE | CREATE INDEX | 与 ROW EXCLUSIVE 冲突 |
| 6 | SHARE ROW EXCLUSIVE | | 自斥 |
| 7 | EXCLUSIVE | | 只与 ACCESS SHARE 兼容 |
| 8 | ACCESS EXCLUSIVE | DROP、TRUNCATE、VACUUM FULL、多数 ALTER | 与一切冲突，包括 SELECT |

两个从矩阵直接得出的生产结论：

其一，**CREATE INDEX（5 级 SHARE）与增删改（3 级 ROW EXCLUSIVE）互斥**。建索引期间写不进来，写繁忙期间建不了索引。生产上要用 CREATE INDEX CONCURRENTLY（CIC），它只需 4 级锁，不阻塞写；代价是要分两个事务、多次扫描表，且**失败会留下失效索引**（需手动清理）。

其二，**VACUUM 只要 4 级锁，但 4 级自斥**：同一张表同时只能跑一个 VACUUM。这就是「不建议单表太大」的原因之一：死元组越多 VACUUM 跑得越久，期间这表的其他维护动作全得排队；大表应当分区，让 VACUUM 化整为零。

## 二、实测：未提交的 INSERT 卡住 CREATE INDEX

按矩阵推演：A 会话在事务里 INSERT 一行（持有 ROW EXCLUSIVE 未提交），B 会话建索引（请求 SHARE）就该被卡住。实测（容器内）：

```text
-- 会话 A：BEGIN; INSERT ...; （持有锁 12 秒后 ROLLBACK，pid_a = 171）
-- 会话 B：CREATE INDEX idx_t_lock_val ON t_lock (val);   （pid_b = 179）

-- 第三个会话诊断：
SELECT pid, pg_blocking_pids(pid) AS blocked_by,
       wait_event_type, wait_event, left(query, 46) AS sql_now
FROM pg_stat_activity
WHERE wait_event_type = 'Lock' AND backend_type = 'client backend';

 pid | blocked_by | wait_event_type | wait_event |                    sql_now
-----+------------+-----------------+------------+-----------------------------------------------
 179 | {171}      | Lock            | relation   | CREATE INDEX idx_t_lock_val ON t_lock (val);
```

`pg_blocking_pids(pid)` 直接回答「谁挡住了我」：B（179）正被 A（171）阻塞，等待事件是 `Lock/relation`。A 回滚后，B 的索引立刻建成。诊断一条链，两把工具就够：`pg_stat_activity` 看谁在等什么，`pg_blocking_pids` 顺藤摸瓜。

## 三、等待队列是公平的，公平会放大阻塞

PG 的锁请求按**先来先服务**排队：后面的请求必须排在前面所有请求之后。看这个三方实验：A 持有 ROW EXCLUSIVE；B 请求 SHARE（与 A 冲突）排队；此时 C 只是想普通 INSERT 一行。按冲突矩阵，C 的 ROW EXCLUSIVE 与 A 的 ROW EXCLUSIVE 是**兼容**的，C 本不该等；但队列里排着 B 的 SHARE 请求，SHARE 与 ROW EXCLUSIVE 冲突，C 被迫排在 B 后面：

```mermaid
sequenceDiagram
    participant A as A 持有 ROW EXCLUSIVE
    participant Q as 等待队列
    participant B as B 请求 SHARE
    participant C as C 请求普通 INSERT
    A->>Q: 事务未提交 持锁
    B->>Q: 与 A 冲突 进队等待
    C->>Q: 与 A 兼容 但必须排在 B 之后
    Note over C: 被迫等待 lock_timeout 到点被取消
```

实测 C 设置了 2 秒的 `lock_timeout` 后如期报错：

```text
ERROR:  canceling statement due to lock timeout
LINE 1: INSERT INTO t_lock VALUES (200, 'c');
```

单看这条 INSERT 谁都无辜，堵它的是排在前面的 DDL 请求。这就是生产上必须给关键操作设置 `lock_timeout`（常见几十秒到两分钟）的原因：不让长队越排越长，把阻塞控制在自己手里。反过来，如果你明知表写入繁忙还要建索引，请用 CIC：它只要 4 级锁，与 ROW EXCLUSIVE 兼容。

## 四、锁的内存上限与 fastpath

表级锁记录在共享内存的锁表里，容量有上限：`max_locks_per_transaction × max_connections`，默认 64 × 100 = **6400** 个。超限时报 `out of shared memory`。别被参数名迷惑：`max_locks_per_transaction` 是平均值而非单事务上限，一个事务锁几千个对象照样能把它撑爆（批量 DDL、大分区表 truncate 要当心）。

为了减少对锁表的访问，PG 有个 fastpath 机制：弱锁（1/2/3 级）在目标表上没有强锁时，可以直接记在后端进程的**本地**小数组里，不必进共享锁表。这个数组在源码里写死为 16 个槽（`FP_LOCK_SLOTS_PER_BACKEND`），一个会话触碰的表和索引超过这个规模，fastpath 就开始失效，锁操作退回共享锁表。由此又引出一个反直觉的调优结论：**垃圾索引太多会拖慢一切**，每次走索引的查询都要对涉及的关系加锁，索引越多，锁操作越多，fastpath 越容易塞满。实测一个事务触碰 17 张表时，pg_locks 里能看到全部 17 张表的锁记录（加上查询自身涉及的视图，共 18 条）：

```text
 locked_rel |      mode
------------+-----------------
 t_fp1        | AccessShareLock
 t_fp2        | AccessShareLock
 ...（共 17 张表）
```

会话触达的对象规模，直接决定锁管理的开销。定期清理无用索引，不只是省空间。

## 五、行级锁：写在元组头上，没有数量上限

行级锁不需要全局结构：它就写在**数据页中元组头的 t_xmax 等字段里**，随行落盘。因此行锁数量理论上没有上限，锁一万行也不会撑爆内存。行锁有四种模式，用 pgrowlocks 扩展可以隔着会话看别人持有什么行锁。实测三种典型场景（持有方未提交时，另一会话执行 `SELECT * FROM pgrowlocks('t_lock')`）：

```text
-- 普通 UPDATE WHERE id = 1
 locked_row | xids  |       modes       | pids
------------+-------+-------------------+------
 (0,1)      | {746} | {"No Key Update"} | {99}

-- SELECT * FROM t_lock WHERE id = 1 FOR UPDATE
 (0,1)      | {749} | {"For Update"}   | {142}

-- SELECT * FROM t_lock WHERE id = 1 FOR KEY SHARE
 (0,1)      | {750} | {"For Key Share"} | {157}
```

细看这个设计：普通 UPDATE 只拿 **No Key Update**：它允许别人并发地对**非键列**做更新，甚至允许别人 FOR KEY SHARE 保护外键引用；只有会修改键值（影响外键引用）的更新才升级为 **For Update**。这种细分正是「减少不必要冲突」思想的延伸，配合 6-2 节的隔离级别，构成 PG 并发控制的主体。

## 六、轻量级锁与自旋锁：内存世界的红绿灯

再往下两层锁保护的不是数据，而是**内存结构**：

**轻量级锁（LWLock）**保护共享内存中的哈希表、指针等结构，典型代表：访问任何数据块前要先过 buffer_mapping（buffer 哈希表的定位锁）、修改页内容要拿 buffer_content、写 WAL 页要 wal_write。高并发下在 `pg_stat_activity` 里看到这些等待事件，说明瓶颈在共享内存的争用上，对策是调大 shared_buffers、用 fillfactor 留出页内空间减少页分裂、或用分区打散热点。缓冲映射哈希表本身还切成了 128 个分区锁来分散争用，「分区减少热点」这个思路在内核里同样适用。

**自旋锁（spinlock）**是最底层的一层：保护临界变量，特点是**忙等**：拿不到锁就原地转圈烧 CPU，没有等待队列、没有死锁检测、也不随事务结束释放。它是性能问题里最难缠的一类，因为它直接烧掉用户态 CPU。

一个载入案例库的经典事故：某客户把 PG 从 9.6 升到 13，业务没变、参数没变，CPU 却直线飙到 100%+。perf 采样定位到热点在 `TransactionIdLimitedForOldSnapshots` 函数：只要打开了 `old_snapshot_threshold` 参数，**每个后端进程每次做页剪枝都会走一遍这段带自旋锁的判断逻辑**。复现实验：同样并发、同样 SQL，只开这个参数，CPU 就大幅上涨；关掉立即恢复。该参数在 PG14 后已大幅改进，结论是：PG14 之前的环境慎开此参数（默认 `-1` 关闭，实测如此），CPU 本就饱和的系统开了它，负载会明显抬升。

## 小结

- 表级锁八级，从 SELECT 的 ACCESS SHARE 到 DROP/TRUNCATE/VACUUM FULL 的 ACCESS EXCLUSIVE；4 级自斥意味着单表只有一个 VACUUM，大表要分区；
- CREATE INDEX 与增删改互斥，生产建索引用 CIC（只要 4 级锁，失败会留失效索引）；诊断阻塞用 pg_stat_activity + pg_blocking_pids，实测 CREATE INDEX 被 {171} 阻塞、等待事件 Lock/relation；
- 锁等待队列先来先服务，普通 INSERT 会被排在前面的 CREATE INDEX 请求连坐阻塞；给关键操作设 lock_timeout（实测 2 秒到点报 canceling statement due to lock timeout）；
- 锁表上限 = max_locks_per_transaction × max_connections（默认 6400）；fastpath 让弱锁绕开锁表，但每会话仅 16 个槽，索引泛滥会让它失效；
- 行级锁写在元组头上、数量无上限；普通 UPDATE 拿 No Key Update，为非键更新和外键保护留出并发空间；
- 轻量级锁护内存结构（buffer_mapping 等，128 分区），自旋锁忙等烧 CPU，PG14 前慎开 old_snapshot_threshold。

锁体系管住了冲突，但冲突双方僵持不下时会发生什么？下一节专门解剖死锁：怎么诊断、PG 怎么检测与解除。

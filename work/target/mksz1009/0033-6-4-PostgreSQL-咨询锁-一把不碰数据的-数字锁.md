---
disableNunjucks: true
title: "PostgreSQL 咨询锁：一把不碰数据的「数字锁」"
date: 2026-11-25 10:04:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 咨询锁：一把不碰数据的「数字锁」

秒杀、抢券、限量开售，凡是「成千上万个请求同时撞同一条记录」的场景，都绕不开分布式锁。常见的方案是引入 Redis（SET NX/DEL）、ZooKeeper（临时节点 + Watcher）或 Consul（Acquire/Release），但很少有人知道：PostgreSQL 自己就内置了一套咨询锁（advisory lock），不锁任何表、任何行，只锁一个**与应用约定的数字**，比行锁快得多，也不会像「在表里存个 is_locked 标志位反复 UPDATE」那样造成表膨胀。先用两个实验讲清 NOWAIT 与 SKIP LOCKED 这对行锁优化，再实测咨询锁的会话级/事务级用法与性能，全部输出来自 PostgreSQL 16 容器。

## 一、从秒杀说起：行锁为什么扛不住热点

秒杀的典型形态是：一万个人同时 `UPDATE 库存表 SET 数量 = 数量 - 1 WHERE id = 同一个商品`。UPDATE 是排他的行级锁：同一时刻只有一个人在改，其余全部排队。排队的人在 6-3 节见过：后来者会在锁表里给持锁事务的 txid 加共享锁，干等到前者提交。热点越热，队伍越长。

PG 提供了两个行锁层面的减压阀。实测一：行被锁住时，`FOR UPDATE NOWAIT` 不排队、立即报错：

```sql
-- 会话 A：BEGIN; SELECT * FROM t1 WHERE id <= 5 FOR UPDATE; （挂住 6 秒）
-- 会话 B：
SELECT * FROM t1 WHERE id <= 5 FOR UPDATE NOWAIT;
-- ERROR:  could not obtain lock on row in relation "t1"
```

实测二：`FOR UPDATE SKIP LOCKED`（PG 9.5 引入）更聪明：不报错也不等待，直接跳过拿不到的行：

```sql
-- 会话 A：BEGIN; SELECT * FROM t1 WHERE id = 1 FOR UPDATE; （锁住第 1 行）
-- 会话 B：
SELECT id FROM t1 ORDER BY id FOR UPDATE SKIP LOCKED;
--  id
-- ----
--   2
--   3
--   4
--   5      ← 第 1 行被锁，自动跳过
```

一个像「免费升仓，升不了就算了」，一个像「靠窗没了，那就订不靠走廊的」。任务队列表（worker 抢占待处理行）就是 SKIP LOCKED 的黄金场景。但它们终究要**真正去扫行、去碰数据**：有没有更轻的锁？这就是咨询锁。

## 二、咨询锁：锁定一个与数据无关的数字

咨询锁是 PG 提供给**应用层显式调用**的锁：锁的对象是一个数字（一个 `bigint` 键，或两个 `int` 键），与库、表、行完全无关。它的价值对比很直白：如果用表来模拟锁（存一个 `is_locked` 字段，抢到就 UPDATE 成 true），在 MVCC 机制下每次更新都留一条死元组，表迅速膨胀，还得靠 VACUUM 收拾；而咨询锁快、免膨胀、会话结束自动清理，甚至不需要去检索任何一行。

函数家族按两个维度划分，共八个常用函数：

| 维度 | 选项 | 函数示例 |
|---|---|---|
| 生命周期 | 会话级（须显式解锁，断开时自动清理） | `pg_advisory_lock` / `pg_advisory_unlock` / `pg_advisory_unlock_all` |
| 生命周期 | 事务级（提交或回滚时自动释放） | `pg_advisory_xact_lock` |
| 模式 | 排他 / 共享 | `pg_advisory_lock` / `pg_advisory_shared_lock` |
| 行为 | 阻塞等待 / 立即返回布尔值 | `pg_advisory_lock` / `pg_try_advisory_lock` |

它虽然是「咨询」性质（不由数据库自动管理），但完全运行在锁管理器里：会进 pg_locks、会阻塞、甚至参与死锁检测，只是**语义**由应用层约定：数字 12345 代表什么，全看你们的应用怎么定义。

## 三、实测：会话级与事务级咨询锁

先看会话级 + 非阻塞试探。会话 A 锁住数字 12345；会话 B 先试（拿不到返回 false），等 A 解锁后再试（成功）：

```sql
-- 会话 B：SELECT pg_try_advisory_lock(12345);
 try_during_hold
-----------------
 f                ← A 持有期间

 try_after_unlock
------------------
 t                ← A 调用 pg_advisory_unlock(12345) 之后
```

事务级的阻塞形态更有代表性。会话 A 用 `pg_advisory_xact_lock(1)` 锁住数字 1 并挂起事务；会话 B 请求同一个数字，中途从第三个会话观察：

```sql
SELECT locktype, objid, mode, granted, pid FROM pg_locks WHERE locktype = 'advisory';
 locktype | objid |     mode      | granted | pid
----------+-------+---------------+---------+-----
 advisory |     1 | ExclusiveLock | f       | 130   ← B 在排队
 advisory |     1 | ExclusiveLock | t       | 123   ← A 持有
```

```mermaid
sequenceDiagram
    participant A as 会话A
    participant L as 锁管理器
    participant B as 会话B
    A->>L: pg_advisory_xact_lock 1
    L-->>A: 获得锁 objid=1 granted t
    B->>L: pg_advisory_xact_lock 1
    Note over L: granted f 等待事件 Lock advisory
    A->>L: COMMIT 锁随事务自动释放
    L-->>B: 接手锁 granted t
```

等待方的 `pg_stat_activity` 显示等待事件为 `Lock/advisory`（与行锁的 `Lock/relation` 区分得清清楚楚）。A 提交后，锁随事务结束自动释放，B 立刻接手，全程没有任何一行数据被读取或修改，这正是它快的根源。

## 四、实测性能：咨询锁到底有多便宜

用 pgbench 在容器里跑一组 32 并发、12 秒的对比（数值随机器浮动，看相对量级）：

```text
-- 脚本一：SELECT pg_advisory_xact_lock(:id);   -- id 随机，纯咨询锁
tps = 171656.943672

-- 脚本三：UPDATE upd SET cnt = cnt - 1 WHERE id = 1;   -- 热点行裸更新
tps = 1072.983687
```

单次咨询锁约 0.19 毫秒级延迟，纯锁吞吐是热点行更新的 **160 倍**：后者被那一行数据的行锁与落盘牢牢限制住。课程引用的德哥（叠宝）实测数据量级更大：纯咨询锁 39.1 万/秒、咨询锁+更新 8.6 万/秒、NOWAIT+更新 6.5 万/秒（更强劲的硬件上的绝对值），结论一致：**咨询锁把加锁本身的 CPU 开销压到了最小**。一个编写细节要注意：`pg_advisory_xact_lock` 返回 void，想把它放进 WHERE 子句得写成 `... AND pg_advisory_xact_lock(1) IS NOT NULL`，直接 AND 会在 PG16 上报 `argument of AND must be type boolean`（实测踩过的坑）。

## 五、使用姿势与注意事项

- **键的语义由应用约定**：比如「数字 10001 = 2026 年双十一种子仓」，跨服务共用时先定契约再上锁；两个 int 形态可以天然表达「对象类型 + 对象 ID」；
- **会话级锁记得解锁**：连接池复用连接时，忘了 `pg_advisory_unlock` 的锁会一直跟到连接断开；事务级锁（xact 系列）没有这个烦恼，优先用它；
- **咨询锁参与死锁检测**，但语义上它是「应用间的君子协定」，它不阻止任何人去改数据，防的是「两个进程同时进入同一段临界逻辑」；
- 高频互斥、无需持久化的场景（任务调度防重入、缓存重建防击穿、秒杀扣减前置校验）是最甜的收益区间；需要持久化的锁语义（崩溃后仍需持有）还是回到数据库状态字段或外部组件。

## 小结

- NOWAIT 让抢不到锁的请求立即报错，SKIP LOCKED 让 worker 只拿可得的行（实测跳过被锁的第 1 行拿到 2-5）；
- 咨询锁锁定一个与数据无关的数字，快、免膨胀、免检索，会话级断开自动清理、事务级提交自动释放；
- 实测 pg_locks 里 advisory 条目 granted t/f 一目了然，等待事件为 Lock/advisory；
- 容器实测：纯咨询锁 17.2 万 tps，约为热点行更新（约 1000 tps）的 160 倍，课程引用的硬件实测达 39.1 万/秒；
- xact 系列优先；void 返回值放进 WHERE 要 `IS NOT NULL` 变布尔；键的语义靠应用层契约。

咨询锁是行锁世界的「体外循环」，但真正的僵局（两个事务各持一把锁互不相让）还得靠数据库的死锁检测来终结。下一节解剖死锁：如何诊断、PG 如何自动解除。

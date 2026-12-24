---
disableNunjucks: true
title: "PostgreSQL 死锁解剖：互等的两个事务，谁来打破僵局"
date: 2026-11-25 10:06:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 死锁解剖：互等的两个事务，谁来打破僵局

死锁的画面感很强：早高峰的公交车门口，一位大爷一只手扒住了扶手、另一只手被大娘拦着；大娘不放，大爷进不去；大爷不放，大娘也过不去，没人让步，谁也别想动。数据库里的事务死锁一模一样：两个事务各持有对方下一步需要的资源，在没有外力的情况下永远互等。这里讲清三件事：死锁的完整定义与检测机制（谁会被「牺牲」）、两个亲手构造的死锁实验（包括一个反直觉的结论：单条 SQL 语句的加锁并不是原子的），以及写代码时必须遵守的四条加锁原则。实验均在 PostgreSQL 16 容器中完成。

## 一、什么是死锁

死锁的严格定义：**在不借助外力的情况下，事务之间因无法自行解决的循环依赖而永远相互等待**。程序 A 持有资源 1 想要资源 2，程序 B 持有资源 2 想要资源 1。环一旦形成，只能靠外力打破。

```mermaid
flowchart LR
    A[事务A 持有 id=1 的行锁] -->|等待 id=2| B[事务B 持有 id=2 的行锁]
    B -->|等待 id=1| A
    D[死锁检测器 每 deadlock_timeout 醒一次] -->|打破环路 中止一方| A
```

数据库对死锁有三层手段：**预防**（事前通过加锁顺序等约定杜绝环路，代价是可能带来不必要的回滚与开销，冲突不频繁时反而浪费）、**检测**（事后定期探测等待图中的环）、**恢复**（发现环后中止环中一个事务，释放它的锁）。PostgreSQL 的检测节奏由 `deadlock_timeout` 控制，实测默认 **1 秒**：等待锁的进程每等满 1 秒就醒来发起一次死锁探测，探测本身有成本，所以这个值不宜设得过小。

## 二、实测一：教科书式的死锁

建一张三行的表，两个会话以**相反的顺序**更新前两行（PG 16 容器实测）：

```sql
-- 会话 A                            -- 会话 B
BEGIN;                                BEGIN;
UPDATE t SET salary=salary+10 WHERE id=1;   UPDATE t SET salary=salary+10 WHERE id=2;
-- 各自挂起数秒后交叉执行第二步
UPDATE t SET salary=salary+10 WHERE id=2;   UPDATE t SET salary=salary+10 WHERE id=1;
COMMIT;                                ROLLBACK;
```

A 先锁 id=1，B 先锁 id=2；随后 A 去锁 id=2（B 持有）、B 去锁 id=1（A 持有），环就此形成。约 1 秒后，发起检测的一方收到完整报错：

```text
ERROR:  deadlock detected
DETAIL:  Process 79 waits for ShareLock on transaction 736; blocked by process 86.
Process 86 waits for ShareLock on transaction 735; blocked by process 79.
HINT:  See server log for query details.
CONTEXT:  while updating tuple (0,2) in relation "t"
```

DETAIL 把整条等待链打印得明明白白：进程 79 等 86、进程 86 等 79，两个事务号互指。被中止的一方（发起检测者）事务回滚，另一方得以继续推进；实验结束时两边的更新都回滚了，三行数据完好如初。线上看到这种报错，`blocked by process XXX` 就是你要去排查的会话。

## 三、谁会被牺牲：一个例外与一个分布式场景

**默认规则**是「发起检测的事务被中止」，但有一个重要例外：如果死锁环里有一个 autovacuum 进程，且它并非在做防止事务 ID 回卷（anti-wraparound）的强制冻结，那么**被牺牲的是 autovacuum**：业务事务优先活下来。

死锁也不只发生在单机。流复制场景下，备库的 startup 进程按主库事务提交顺序逐条回放 WAL。设想主库一个事务先后对表 t1、t2 加 8 级锁（比如两次 ALTER TABLE），备库回放时也要按同样顺序取这两把 8 级锁；如果备库上恰好有用户会话先查了 t2 再查 t1，回放进程在等 t2 上的查询放锁，用户会话又在等回放持有的 t1 锁，备库上同样成环。PG 会以 recovery conflict 的方式打破它：取消用户的查询（`canceling statement due to conflict with recovery`）。所以锁顺序问题在主备架构里同样存在，这正是流复制章节要展开的内容。

## 四、「SQL 语句是原子的吗」？不是

一条 UPDATE 看似原子，但**它的加锁动作不是一次性完成的**：执行到哪一行，才锁定哪一行，前面的行先锁、后面的行后锁，行与行之间还可能隔着函数调用、网络往返。于是有趣的事情发生了：两条 UPDATE 各自内部没有交叉的加锁顺序，依然可能死锁。实测构造：

```sql
CREATE INDEX idx_t_salary_desc ON t (salary DESC);   -- 倒序索引
CREATE FUNCTION sleep_n(n numeric) RETURNS numeric
LANGUAGE sql AS $$ SELECT pg_sleep(2); SELECT n + 100.00; $$;
```

会话 A 用普通顺序扫描（堆的正序，先锁 id=1 再锁 id=2），会话 B 关闭顺序扫描（`SET enable_seqscan = off`），走 salary 的倒序索引，先锁 id=2 再锁 id=1。两边执行同一条 `UPDATE t SET salary = sleep_n(salary) WHERE salary < 3000`，sleep_n 让每行处理慢两秒，把加锁过程拉开到肉眼可见的尺度：

```text
-- 会话 A（正序）约 1 秒后：
ERROR:  deadlock detected
DETAIL:  Process 103 waits for ShareLock on transaction 749; blocked by process 110.
Process 110 waits for ShareLock on transaction 748; blocked by process 103.
CONTEXT:  while updating tuple (0,2) in relation "t"

-- 会话 B（倒序）随后正常完成：
UPDATE 2
COMMIT
-- 最终数据：id1=1100、id2=2100（B 的更新全部落库，A 被中止回滚）
```

同一条 SQL、同一批行，仅仅因为**访问行的顺序相反**（正序扫描 vs 倒序索引），就构造出了死锁。结论要刻进设计意识里：不要认为「一条 SQL 就天然安全」，批量更新、ORDER BY 与索引方向、并行执行路径，都可能让两条语句以相反顺序逐行取锁。规划器会自作主张换扫描方式，你能控制的只有业务侧的加锁顺序。

## 五、加锁四原则

把锁章节串起来，可以总结出四条通用原则：

1. **够用即可**：用满足需求的最弱锁模式。只读就用普通 SELECT（1 级锁）而不是 FOR UPDATE；建索引用 CREATE INDEX CONCURRENTLY（4 级）而不是 CREATE INDEX（5 级）；VACUUM FULL 要 8 级锁，pg_repack 的核心思路正是用长时间的弱锁加瞬时的强锁替代它；
2. **越快越好**：事务越短，锁的持有时间越短。能用「短弱锁 + 短强锁」达到目的，就不要长时间攥着强锁；
3. **按需升级**：避免激进的锁，强锁只在必须的时刻才取；
4. **相同顺序**：所有事务按一致的顺序获取锁。回看这篇与前面章节的三个死锁案例（两事务反向更新、备库回放与用户查询、正序与倒序扫描），本质全部是**没有按相同顺序加锁**。

最后记住死锁的隐性代价：每次检测有开销；死锁双方的锁一直占着等待队列，还可能推高锁表内存压力（6-3 节的 6400 上限）。如果日志里频繁出现 `deadlock detected`，第一反应不该是调参数，而是回去检查应用程序的加锁顺序与事务边界，这是应用设计不良的明确信号。

## 小结

- 死锁 = 无法自行解决的循环等待，靠死锁检测器打破：等满 `deadlock_timeout`（默认 1 秒）就发起探测；
- 默认牺牲发起检测的事务；例外是环中的 autovacuum（非 anti-wraparound 时优先牺牲它）；
- 流复制备库同样会死锁：startup 回放与用户查询互等，以 recovery conflict 取消查询告终；
- 单条 SQL 的加锁并非原子，实测正序扫描与倒序索引扫描的同一条 UPDATE 互锁死锁，访问顺序由扫描方式决定；
- 加锁四原则：够用即可、越快越好、按需升级、相同顺序；日志里的大量 deadlock detected 是应用设计不良的信号。

至此并发控制（ACID、隔离级别、锁、死锁）全部讲完。下一章进入索引的世界，先从底层原理开始：B-tree 到底长什么样。

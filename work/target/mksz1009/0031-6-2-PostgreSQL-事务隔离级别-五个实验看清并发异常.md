---
disableNunjucks: true
title: "PostgreSQL 事务隔离级别：五个实验看清并发异常"
date: 2026-11-25 10:00:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 事务隔离级别：五个实验看清并发异常

隔离级别回答的是一个问题：多个事务并发执行时，你愿意容忍哪些「意外」。SQL 标准定义了一整套并发异常：丢失更新、脏读、不可重复读、幻读……PostgreSQL 对此的态度很鲜明：脏读从机制上禁止，其余异常则由隔离级别逐级设防。下面沿用 5-8 节的快照原理，用五个双会话实验完整演示最容易被忽视的两类异常：**丢失更新**与**读偏序**，看在默认的 READ COMMITTED 下它们怎么发生、为什么 PG 防不住前者、以及升级隔离级别后发生了什么。所有输出均在 PostgreSQL 16 容器中实测。

## 一、并发异常字典

| 异常 | 通俗解释 |
|---|---|
| 丢失更新 lost update | 两个事务基于同一个旧值各算各的，后提交的把先提交的覆盖掉——两次加一百只剩一次生效 |
| 脏读 dirty read | 读到别人还没提交的修改，好比转账还没按确认键对方就看到金额，一旦对方"取现"而你反悔，凭空多出的钱就是灾难 |
| 不可重复读 non-repeatable read | 同一事务内两次读同一数据，结果不一致 |
| 幻读 phantom read | 同一事务内两次按相同条件查询，第二次多出（或少了）满足条件的行 |
| 读偏序 read skew | 事务内多步读到了数据的"不同时刻"，拼出一个从未存在过的状态 |
| 序列化异常 serialization anomaly | 并发执行的结果不等价于任何一种串行执行顺序的结果 |

```mermaid
sequenceDiagram
    participant A as 事务A
    participant B as 事务B
    participant DB as accounts 表
    A->>DB: 读 alice 余额 1000
    B->>DB: 读 alice 余额 1000
    A->>DB: UPDATE amount = 1100 提交
    B->>DB: UPDATE amount = 1100 锁等待后执行
    Note over DB: 最终 1100 两次加一百只生效了一次
```

PostgreSQL 的有效隔离级别只有三个：READ COMMITTED（默认，`default_transaction_isolation` 实测即它）、REPEATABLE READ、SERIALIZABLE。READ UNCOMMITTED 只是语法存在，行为与 READ COMMITTED 完全一致。级别越高防的异常越多，代价是吞吐量越低。

## 二、实验一：RC 防不住「应用层的丢失更新」

构造 `accounts` 表：alice 1000 元，bob 两个账户 100/900 元。两个会话（默认 READ COMMITTED）都执行「读出余额、加一百、写回」这个应用逻辑：

```sql
-- 会话 A 与会话 B 各自执行（值都是应用层算好的）
BEGIN;
SELECT amount FROM accounts WHERE id = 1;      -- 两个会话都读到 1000.00
UPDATE accounts SET amount = 1100 WHERE id = 1; -- 各自写入 1100
COMMIT;
```

会话 A 先提交；会话 B 的 UPDATE 会先在行锁上等一会儿，A 提交后它继续执行并成功。最终结果：

```text
 id | client | amount
----+--------+--------
  1 | alice  |   1100     ← 应该是 1200！
  2 | bob    | 100.00
  3 | bob    | 900.00
```

**两次加一百，只生效了一次**。原因并不神秘：UPDATE 里的 `1100` 是应用层算好的常量，PostgreSQL 无法知道「1100 与当初读到的 1000 存在业务关联」，它只看到两条普通的赋值更新，数据库层面每条语句都正确，业务层面却丢了数据。这就是「PG 无法预防应用层面的更新丢失」的含义。修复方式是在数据库侧完成计算：

```sql
UPDATE accounts SET amount = amount + 100 WHERE id = 1;
UPDATE accounts SET amount = amount + 100 WHERE id = 1;
-- 实测：alice 变为 1200，一分不丢
```

表达式让「加一百」发生在数据库读取最新值的时刻，天然免疫覆盖。另一个思路是升级隔离级别：在两个 REPEATABLE READ 会话里重演同样的冲突，后到者的 UPDATE 会直接报错（实测）：

```text
ERROR:  could not serialize access due to concurrent update
```

RR 不再悄悄覆盖，而是把冲突摆在台面上让应用决定重试还是放弃。

## 三、实验二：读偏序，RC 的两次快照拼接出假账

回到 bob 的两个账户（100/900）。事务 A 做一笔内部转账：账户 2 转 100 到账户 3；事务 B（默认 RC）在同一事务里分两步读 bob 的账户做汇总。

```sql
-- 会话 B（READ COMMITTED）
BEGIN;
SELECT amount FROM accounts WHERE id = 2;  -- 第一次读：100.00（转账尚未提交）
SELECT pg_sleep(9);                         -- 期间转账事务提交了
SELECT amount FROM accounts WHERE id = 3;  -- 第二次读：1000.00
ROLLBACK;
```

实测输出正是 `first_read_id2 = 100.00`、`second_read_id3 = 1000.00`。B 汇总出的 bob 总资产是 **1100**，而真实余额始终是 1000，两次读走了两个不同的快照，拼出了一个从未存在过的状态，这就是读偏序。它本质上是不可重复读的「多行版本」：RC 每条语句拿新快照，长事务内的多步读天然可能错位。

把会话 B 换成 REPEATABLE READ 再跑一遍同样的剧本：

```text
first_read_id2  = 100.00
second_read_id3 =  900.00   ← 快照固定，转账提交对它不可见
```

bob 总资产 100+900=1000，账是平的。RR 事务用一张固定的快照看世界（5-8 节实测过它的快照始终不变），顺带也消除了 PG 里的幻读，这一点比 SQL 标准更严格，标准允许 RR 出现幻读。转账方那头不必修改：`amount = amount ± 100` 的表达式更新在 RR 下同样安全。

## 四、隔离级别怎么选

| 级别 | PG 实际行为 | 典型用法与代价 |
|---|---|---|
| READ UNCOMMITTED | 语法存在，等效 RC | 无意义 |
| READ COMMITTED（默认） | 不脏读；可能不可重复读、读偏序、幻读、序列化异常 | 绝大多数应用的选择；不为维持一致性终止事务，只在真正失败时报错；性能最好 |
| REPEATABLE READ | 不可重复读、幻读都不出现；并发更新同行使事务报错 | pg_dump 备份就用它换一致性快照；缺点是长事务下报错需要应用重试 |
| SERIALIZABLE | 防止一切并发异常（SSI 实现，核心是谓词锁跟踪事务依赖） | 最省心也最贵：吞吐量显著下降；备库（热备）上不可用，且不能与其他级别混用于同一事务 |

选型的原则可以浓缩成三句：默认 RC 足够好，前提是写操作用表达式而不是应用层算好的常量；需要跨多条语句的一致视图（报表、备份）时上 RR；只有当业务正确性完全依赖「并发结果等价于某种串行顺序」时，才付出 SERIALIZABLE 的吞吐代价。写了并发代码，就必须知道自己站在哪个隔离级别上、它放过哪些异常，否则像丢失更新这种 bug，只在生产高峰期出现，测试环境永远复现不出来。

## 小结

- PG 有效隔离级别三个：READ COMMITTED（默认）、REPEATABLE READ、SERIALIZABLE；READ UNCOMMITTED 等效 RC；
- 脏读被 MVCC 从机制上禁止，任何级别都不可能发生；
- RC 防不住应用层的丢失更新：实测两个会话各写 1100，两次加一百只生效一次；修复靠 `SET amount = amount + 100` 表达式，或靠 RR/Serializable 把冲突变成报错；
- 读偏序是 RC 的固有属性：同事务两次读走了两个快照（实测 100 与 1000，汇总 1100≠1000），RR 的固定快照消除它；
- PG 的 RR 比 SQL 标准更严：连幻读也不会出现；
- SERIALIZABLE 由 SSI + 谓词锁实现，防护最全但吞吐最低，且备库不支持。

并发异常的防线建好后，还要看清冲突发生时数据库内部到底发生了什么，下一节拆解 PostgreSQL 的锁体系：表级锁、行级锁与轻量级锁。

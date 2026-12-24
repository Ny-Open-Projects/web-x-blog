---
disableNunjucks: true
title: "PostgreSQL 分区表维护"
date: 2026-11-29 22:38:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 分区表维护

创建分区表只是开始，日常运维的常态是加分区、卸分区、搬数据。这些操作各自的锁行为、默认分区的隐藏账单、分区表之间 JOIN 的打开方式，决定了分区表用起来是红利还是负担。这一节把维护动作逐个实测，锁级别用 pg_locks 现场取证。环境为 PostgreSQL 16.4。

## 一、默认分区的账单

默认分区是垃圾桶，不满足任何子分区规则的数据来者不拒。从约束的角度看它的本质很直白：默认分区的约束就是其他所有分区约束的取反，一月、二月的显式分区之外，剩下的全归它。

但垃圾桶会带来两笔账。第一笔：新增显式分区时的冲突。默认分区里躺着一条三月数据，此时想补建三月分区：

```sql
CREATE TABLE ptab01_202303 PARTITION OF ptab01
FOR VALUES FROM ('2023-03-01 00:00:00+08') TO ('2023-04-01 00:00:00+08');
```

```text
ERROR:  updated partition constraint for default partition "ptab01_default"
        would be violated by some row
```

PG 要保证一行数据只会落在一个分区，新分区的范围与默认分区现状重叠，就先得把默认分区扫一遍核对冲突。默认分区不大时只是慢，攒到上百 GB 再扫就是灾难。标准处理流程是把冲突数据先转出去：备一份默认分区数据、清掉冲突行、建新分区、把数据插回，实测一轮后那行三月数据稳稳落在 ptab01_202303 里。

第二笔更隐蔽：ATTACH 新分区时，PG 会对默认分区上八级锁，实测 pg_locks 里 ptab01_default 挂着 AccessExclusiveLock。更麻烦的是，默认分区没有声明边界，计划器无法把它裁剪掉，于是 ATTACH 期间任何查询——哪怕带着分区键——都要路过默认分区，全部被卡。把默认分区删掉重测，同一时刻带分区键的查询安然返回两行数据。这就是巡检一节反复强调默认分区要小的原因：它不大，维护动作才不拖累全库；PG 12 以前的版本更要直接避开默认分区。

顺带回应一个常见替代方案：既然没有 Oracle 那种 interval 自动分区，能不能用函数加触发器自己造一个？能，但每插入一行都要跑一次路由判断，高并发写入的开销立刻显形，效率不如原生路由。想自动化，交给下一节的分区插件更合适。

## 二、加分区：两种姿势的锁差别

第一种姿势是上一节用过的直连语法：

```sql
CREATE TABLE ptab01_202304 PARTITION OF ptab01
FOR VALUES FROM ('2023-04-01 00:00:00+08') TO ('2023-05-01 00:00:00+08');
```

它会一直持有父表的八级锁。把这条语句放进未提交的事务里，另一会话查 pg_locks 取证：

```text
        mode         | locktype
---------------------+----------
 AccessExclusiveLock | relation
```

八级锁在手的整个事务期间，父表读写全部排队，实测一张 `SELECT count(*) FROM ptab01` 在 lock_timeout=2 秒下被取消。生产库上这张父表是业务要道，卡几秒就是事故。

第二种姿势分两步：先用 LIKE 复制一份结构一模一样的表，再挂到分区树上：

```sql
CREATE TABLE ptab01_202305 (LIKE ptab01 INCLUDING ALL);
ALTER TABLE ptab01 ATTACH PARTITION ptab01_202305
FOR VALUES FROM ('2023-05-01 00:00:00+08') TO ('2023-06-01 00:00:00+08');
```

同样放进未提交事务里取证，父表上只挂着四级锁：

```text
           mode           | locktype
--------------------------+----------
 ShareUpdateExclusiveLock | relation
```

四级锁不阻塞读写，ATTACH 期间带分区键的查询实测正常返回。PG 12 起 ATTACH 对父表只需四级锁（更早版本仍是八级），这也是「PG 12 以后原生分区才真正可用于生产」的原因之一。线上加分区的最佳实践由此定型：LIKE INCLUDING ALL 准备好新表，ATTACH 挂上去，全程不挡业务；事先无数据的场景下 ATTACH 本身也很快。

## 三、卸分区：DROP、DETACH 与 DETACH CONCURRENTLY

卸载有三种姿势，语义完全不同。不再要这份数据，直接 `DROP TABLE` 子分区，连同数据一起消失。只想把子分区从分区树解绑、表和数据原样保留（比如搬去归档库），用 DETACH：

```sql
ALTER TABLE ptab01 DETACH PARTITION ptab01_202305;
```

解绑后父表查询不再包含它的数据，ptab01_202305 作为普通表原地存活，数据一行不少。

DETACH 传统上是八级锁。PG 14 起支持在线版本：

```sql
ALTER TABLE ptab01 DETACH PARTITION ptab01_202305 CONCURRENTLY;
```

只对父表上四级锁、不阻塞读写，代价是拆成两个事务、稍慢一些。实测还有一个约束点：它不能跑在事务块里，包一层 BEGIN 会直接报错：

```text
ERROR:  ALTER TABLE ... DETACH CONCURRENTLY cannot run inside a transaction block
```

卸下的分区用 ATTACH 可以随时挂回，挂载时的范围声明与原分区保持一致即可。

两种姿势的锁差别与三种卸载语义，画成一张流程图对照：

```mermaid
flowchart TD
    ROOT["分区表日常维护：加分区与卸分区"] --> ADD["加分区：两种姿势的锁差别"]
    ROOT --> DET["卸分区：三种姿势，语义完全不同"]
    ADD --> C1["姿势一：CREATE TABLE PARTITION OF 直连语法"]
    C1 --> C1a["一直持有父表的八级锁 AccessExclusiveLock"]
    C1a --> C1b["父表读写全部排队，SELECT 在 lock_timeout=2 秒下被取消"]
    ADD --> C2["姿势二：LIKE INCLUDING ALL 准备好新表，再 ATTACH 挂上去"]
    C2 --> C2a["父表上只挂着四级锁 ShareUpdateExclusiveLock，PG 12 起 ATTACH 只需四级锁"]
    C2a --> C2b["不阻塞读写，ATTACH 期间带分区键的查询正常返回"]
    DET --> D1["DROP TABLE：连同数据一起消失"]
    DET --> D2["DETACH：解绑后表和数据原地保留，数据一行不少"]
    DET --> D3["DETACH CONCURRENTLY：PG 14 起的在线版本"]
    D3 --> D3a["只对父表上四级锁，拆成两个事务、稍慢一些"]
    D3a --> D3b["不能跑在事务块里，包一层 BEGIN 会直接报错"]
```

## 四、UPDATE 分区键：行会搬家

PG 11 起，更新分区键会把行搬到新分区。实测一条一月数据改成三月：

```sql
INSERT INTO ptab01 VALUES (9,'2023-01-20 10:00+08');
UPDATE ptab01 SET tm = '2023-03-10 10:00+08' WHERE id=9;
SELECT tableoid::regclass, id, tm FROM ptab01 WHERE id=9;
```

```text
 tableoid::regclass | id  |           tm
--------------------+-----+------------------------
 ptab01_202303      |   9 | 2023-03-10 10:00:00+08
```

tableoid 从 ptab01_202301 变成 ptab01_202303，行完成了跨分区搬家。这个能力让按时间分区表的「改单」场景不用先删后插，但搬家本质是删除加插入，批量更新分区键的代价要有数。

## 五、分区表 JOIN：partitionwise 两个开关

两张分区模式相同的分区表做 JOIN 或聚合时，默认的执行方式是两边各自 Append 所有分区、再整体 JOIN。PG 11 引入的两个参数可以改成按分区配对执行：enable_partitionwise_join 与 enable_partitionwise_aggregate。实测同一句 JOIN，两种计划：

```text
默认关闭：                          打开 enable_partitionwise_join：
Hash Join                          Append
  -> Append                          -> Hash Join   (202301 配 202301)
       -> Seq Scan on p_orders_202301      -> Nested Loop (202302 配 202302)
       -> Seq Scan on p_orders_202302
  -> Hash
       -> Append
            -> Seq Scan on p_items_202301
            -> Seq Scan on p_items_202302
```

关闭时全量数据扫完再关联；打开后一月配一月、二月配二月，各自小规模 JOIN，上层只需收尾。它默认关闭，因为受益条件苛刻：两张表分区模式必须一致（不能一张按月一张按年），分区键必须出现在连接条件里，而且计划阶段消耗更多 CPU 与内存。有这类同构大表 JOIN 的场景再打开，按会话或按库设置都行。

## 六、何时开始分区

分区表不是银弹。官方文档给的准则是表大到连物理内存都装不下时再考虑分区；换算成傻瓜式参考量级，记录数到 20 亿、表占 200GB，或者频繁更新的大表到 2 亿行、20GB 这一档，就值得动手了。反过来的教训同样要记住：无谓的分区或糟糕的分区只会带来性能损失，表里就一百条数据非要拆十个分区，每个子表十条，优化器多一层路由、维护从一张表变成十张表，纯属给自己找事。版本维度也有一笔账：PG 10 引入原生分区，PG 11 补上哈希分区与分区键 UPDATE 行移动，PG 12 才在性能上真正达标，12 以前的版本建议少用甚至不用原生分区，这个坑在实际案例里见过不少。

再往后的自动化交给插件：pg_partman 这类纯 SQL 面向运维的分区管理器，以及在线转换普通表为分区表、在线收缩的 pg_rewrite 与 pg_squeeze，下一节专门盘点。

## 小结

- 默认分区本质是其他分区约束的取反；新增显式分区会因默认分区里的冲突行报错（would be violated by some row），处理流程是备份数据、清冲突、建分区、插回；ATTACH 还会给默认分区上八级锁，而默认分区在计划里无法被裁剪，ATTACH 期间全库查询被卡；
- 加分区两种姿势：CREATE PARTITION OF 全程父表八级锁（实测 AccessExclusiveLock，SELECT 被 lock_timeout 取消）；LIKE INCLUDING ALL 加 ATTACH 父表只需四级锁（实测 ShareUpdateExclusiveLock，查询正常），线上加分区用后者；
- 卸分区三种语义：DROP 连数据删除、DETACH 解绑后表与数据原地保留、PG 14 起 DETACH CONCURRENTLY 在线解绑（四级锁、两个事务、不能跑在事务块内）；
- PG 11 起 UPDATE 分区键会让行跨分区搬家，实测 tableoid 从一月分区变成三月分区；
- enable_partitionwise_join 与 enable_partitionwise_aggregate 让同构分区表按分区配对 JOIN，默认关闭：要求分区模式一致、分区键在连接条件里，且计划阶段更费 CPU 内存；
- 分区的启动线：表超过物理内存，量级参考 20 亿行或 200GB；一百行拆十个分区这种无谓分区是负资产；PG 12 以前不建议上原生分区。

---
disableNunjucks: true
title: "PostgreSQL 缓存管理：双缓存的红利、代价与治理工具箱"
date: 2026-11-25 09:56:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 缓存管理：双缓存的红利、代价与治理工具箱

PostgreSQL 的一切读写都要穿过两层缓存：shared_buffers 和操作系统的 page cache。这个「双缓存」设计是它查询性能的隐形护城河，也是它内存压力和「查询时快时慢」的病根。下面带你走完缓存治理的全流程：从 Linux 内存三水位线为什么会把数据库进程打到 D 状态讲起，到进程私有的 catcache/relcache 隐患，再到一整套可观测、可预热、可逐出的工具箱（pg_buffercache、pg_prewarm、PG17 的 evict），最后用一组实测数据证明：哪怕 shared_buffers 里几乎没有这张表，page cache 也能让查询快出一个数量级。实验均在 PostgreSQL 16/17 容器中完成。

## 一、双缓存的两面

回顾一下架构：backend 进程先在 shared_buffers 里找数据页，找不到就向操作系统要，这一「要」可能命中 OS page cache，也可能穿透到磁盘。PostgreSQL 不区分 Oracle 那种「逻辑读/物理读」，因为隔着 OS cache 它无从判断。

这个设计的红利是：数据库重启后，OS cache 里的热数据还在，查询性能恢复极快。代价则有两层：

1. **内存被吃两遍**：同一份热数据，shared_buffers 一份、page cache 一份，可用内存被摊薄；
2. **查询延迟不稳定**：同一条 SQL 时快时慢，快的时候命中缓存，慢的时候穿透磁盘，或赶上操作系统在回收内存。

## 二、Linux 内存三水位线：D 状态的来龙去脉

Linux 用三条水位线管理空闲内存：high（高）、low（低）、min（最小）。

```mermaid
flowchart LR
    A[free 内存充足] -->|低于 low 水位| B[唤醒 kswapd 异步回收]
    B -->|回到 high 水位| A
    A -->|低于 min 水位| C[触发 direct reclaim 直接回收]
    C --> D[用户进程同步阻塞 状态 D]
    C --> E[更严重时 OOM Killer 杀进程腾内存]
    D -->|内存回到 high| A
```

- 空闲内存降到 **low 水位**以下，内核的异步回收线程 **kswapd** 被唤醒，在后台慢慢扫描、回收内存页，回到 high 水位即停；
- 但 kswapd 是异步的，扛不住突发并发，一旦内存跌破 **min 水位**，就会触发 **direct reclaim（直接回收）**：这是**同步阻塞**的，谁来申请内存谁自己去回收，进程卡死在内核态，用 `ps` 看就是一个大写的 **D**（不可中断睡眠）状态，必须等内存回收完成才能继续；
- 再恶化下去就是 **OOM Killer**，操作系统按自己的打分挑出「受害者」进程直接杀掉腾内存。

这在 PostgreSQL 生产环境里是真实存在的故障形态：一批 postgres 进程集体 D 状态，内核栈停在 page reclaim 相关调用上，只能等内存回到高水位才恢复。观测手段是 `sar -B`：当 `pgscan/pgscand` 这类指标飙高，说明系统正深陷内存回收。生产故障案例里，大量内存被双缓存和长连接吃掉是常见诱因，这正是后文工具箱要解决的问题。

## 三、catcache 与 relcache：没有淘汰机制的私有缓存

除了 shared_buffers，每个 backend 进程还有自己的私有缓存：

- **catcache（SysCache）**：系统表（pg_class、pg_attribute 等）的缓存。每次查询都要摸系统表拿表结构、列信息，逐次访问系统表太慢，所以第一次访问后就把结果缓在进程私有内存里；
- **relcache**：表自身的访问信息（打开的表、锁、索引描述符等）的缓存。

关键在于：**这两层缓存没有淘汰机制**，不像 OS 的 LRU，也不像 shared_buffers 的 clock sweep，它们只进不出。在多租户/ToB 场景（一个库上万个表和对象），一个连接跑久了，私有内存会被 catcache/relcache 撑到很可观。治理办法很朴素：

1. **及时释放空闲连接**。PostgreSQL 14 起有了 `idle_session_timeout`（空闲会话超时自动断开，实测默认 0 即不启用）；更早只有 `idle_in_transaction_session_timeout`，但它只能管事务内的空闲，管不住纯空闲会话；PG14 之前可以用 pg_timeout 插件，或自己写脚本定期扫 `pg_stat_activity` 把 state 为 idle 的老连接杀掉。
2. 用 `smap`/`pmap` 观察进程私有内存构成，确认是哪一层在膨胀。

## 四、观测与预热：三件套工具

```sql
CREATE EXTENSION pg_buffercache;
```

- **pg_buffercache**：透视 shared_buffers，bufferid、relfilenode（对应哪张表）、relblocknumber、isdirty、usagecount、pinning_backends 等一应俱全，回答「shared_buffers 里现在缓存了哪些表、多少块」；
- **pg_prewarm**：预热。利用 Linux 的 `posix_fadvise` 系统调用「建议」内核把指定数据块提前加载，可选择只进 OS cache，或同时进 shared_buffers。典型场景是数据库重启后对 RT 敏感的核心表做预热。实测：

```sql
CREATE EXTENSION pg_prewarm;
SELECT pg_prewarm('t_pw') AS pages_loaded;
--  pages_loaded
-- --------------
--          834
SELECT count(*) FROM pg_buffercache
WHERE relfilenode = (SELECT relfilenode FROM pg_class WHERE relname='t_pw');
--  buffers_of_t_pw：837（预热后确实驻留）
```

- **pg_fincore**：与 pg_prewarm 同源（fadvise 系），但只观测/操作 OS cache 这一层。

OS cache 这一层还可以用更底层的工具看：`vmtouch`、`pcstat` 能直接报告某个数据文件有多少页驻留在页缓存里，下一节的实测就用它。

## 五、实测：shared_buffers 里几乎没有这张表，查询还是快了 10 倍

构造一张 100 万行、65MB（8334 个页）的表 `t_cache`（heap 文件 `base/5/16392`）。第一步先看 OS cache：vmtouch 报告 **16668/16668 页、65MB、100% 驻留**。然后做三件事：重启数据库（清空 shared_buffers）、`echo 3 > /proc/sys/vm/drop_caches` 清空页缓存（vmtouch 立刻变成 **0/16668、0%**）。注意生产系统慎用这条命令，它会把整机页缓存一勺端，之后所有读都要穿透磁盘。接着跑两次同样的 `SELECT count(*) FROM t_cache;`：

```text
-- 冷跑：shared_buffers 与 OS cache 均为空
Time: 204.493 ms

-- 热跑：紧接着再来一次
Time: 21.305 ms
```

快了约 10 倍。这时用 pg_buffercache 查这张表在 shared_buffers 里的驻留，答案出人意料：

```sql
SELECT count(*) AS buffers_held
FROM pg_buffercache
WHERE relfilenode = (SELECT relfilenode FROM pg_class WHERE relname = 't_cache');
--  buffers_held：192   （表共有 8334 页）
```

只有 192 块：因为大表顺序扫描走的是 ring buffer（环形缓冲，每个 worker 只有 256KB），页用完即让位，表数据几乎不留在 shared_buffers 里。所以热跑的加速**完全来自 OS page cache**：冷跑穿透磁盘，热跑全部命中页缓存（跑完再 vmtouch 一看，又回到 100% 驻留）。这个实验把两个道理讲透了：其一，双缓存绝非一无是处，它让 PG 在 shared_buffers「失守」时仍有第二道防线；其二，监控里看到的「read」未必是物理 IO，5-7 节的结论在这里再次得到验证。

## 六、PG17 新能力：不重启也能逐出 shared_buffers

以前想主动释放 shared_buffers 里某个表的缓存，只能重启数据库。PG17 给 pg_buffercache 加了逐出函数 `pg_buffercache_evict`，按 bufferid 精确移除。实测：

```sql
SELECT pg_buffercache_evict(bufferid) AS evicted
FROM pg_buffercache
WHERE relfilenode = (SELECT relfilenode FROM pg_class WHERE relname = 't_evict');
--  evicted：20 行，全部为 t

SELECT count(*) FROM pg_buffercache
WHERE relfilenode = (SELECT relfilenode FROM pg_class WHERE relname = 't_evict');
--  buffers_after：0
```

20 个缓冲块全部逐出、驻留清零。不过别误会「释放」的含义：被逐出的只是 shared_buffers 里的块，数据仍在 OS page cache 里，再次查询依然很快，这正是双缓存体系的弹性所在。

## 七、shared_buffers 该配多大

既然内存被双缓存摊薄，经验法则就是：**shared_buffers 设物理内存的 25%~40%**，给 OS cache 留出足够空间；设得再大，挤压 page cache 反而得不偿失。这只是一条起点经验，真实配比要结合业务的冷热数据集做压测，拿到基线数据再定。

## 小结

- 双缓存让查询「时快时慢」：命中缓存快，穿透磁盘慢，赶上内存回收更慢；
- Linux 三水位线决定回收方式：low 水位唤醒 kswapd 异步回收，min 水位触发同步阻塞的 direct reclaim，进程进 D 状态，极端时 OOM Killer 直接杀进程；
- catcache/relcache 是每进程私有、无淘汰机制的缓存，多表多对象场景会被撑大，治理靠 idle_session_timeout（PG14+）与及时释放空闲连接；
- 工具箱：pg_buffercache 看驻留、pg_prewarm 预热（fadvise 原理）、vmtouch/pcstat 看 OS cache、PG17 起 pg_buffercache_evict 可无重启逐出；
- 实测证明：65MB 表在两层缓存皆空时 count 耗时 204ms，仅靠 page cache 重建即降到 21ms，而 shared_buffers 里只驻留了 192/8334 块；
- shared_buffers 经验值 25%~40% 物理内存，最终以压测基线为准。

缓存的弹性保证了性能，而数据一致性的最终承诺由事务来兑现。下一章进入事务的世界：先从 ACID 四大特性说起。

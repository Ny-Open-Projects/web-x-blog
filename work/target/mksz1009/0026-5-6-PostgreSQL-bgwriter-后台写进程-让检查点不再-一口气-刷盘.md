---
disableNunjucks: true
title: "PostgreSQL bgwriter 后台写进程：让检查点不再「一口气」刷盘"
date: 2026-11-25 09:50:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL bgwriter 后台写进程：让检查点不再「一口气」刷盘

上一节的结尾留了个伏笔：checkpoint 的执行方式是「把 shared_buffers 里的所有脏页一次刷出去」。如果共享内存很大、检查点间隔又长，这个动作就会集中爆发，形成明显的 IO 尖刺：典型现象是用 pgbench 压测时，每当到达 `checkpoint_timeout`（默认 5 分钟），TPS 就往下掉一截。bgwriter（后台写进程）就是为了抹平这个尖刺而存在的：它在后台勤快地提前写脏页，替检查点和查询进程分担压力。读完你将搞清它的工作方式、四个调优参数、如何用 pg_stat_bgwriter 衡量它干得好不好，以及一个连官方文档都承认「误导人」的指标。文中实验均在 PostgreSQL 16 容器中实测。

## 一、bgwriter 怎么干活：只写到 page cache，不做 fsync

bgwriter 的动作很简单：每隔 `bgwriter_delay`（默认 200ms）醒来一次，扫描 shared_buffers 里的脏页，把它们写出去。但这里有个关键细节：它调用的是操作系统的 write 接口，数据只是**写到了 OS 的 page cache**（页缓存）这一层，并在缓冲区上打个「已写出」的标记；真正把数据落到磁盘的 fsync 动作，依然由 checkpoint 完成。checkpoint 执行时会跳过已打标记的页，只对剩余脏页 write + fsync，压力自然小了很多。

```mermaid
sequenceDiagram
    participant B as bgwriter
    participant C as Checkpoint
    participant PC as OS page cache
    participant D as Disk
    B->>PC: write 脏页 打上已写出标记
    Note over B,PC: bgwriter 只 write 不 fsync
    C->>PC: write 剩余脏页
    C->>D: fsync 真正落盘 跳过已标记的页
```

所以 bgwriter 和 checkpoint 不是竞争关系，而是流水线上的分工：bgwriter 负责「提前搬运到仓库门口」，checkpoint 负责「最后签收发车」。

## 二、第二个作用：别让查询进程自己去刷脏页

bgwriter 还有另一重身份：缓冲区的「保洁员」。当后端进程（backend，即处理你 SQL 的会话进程）需要一个新的缓冲区而 shared_buffers 已满时，它必须用 clock swap（时钟扫描）算法选一个「牺牲者」：指针像钟表一样转圈，每个缓冲块带一个访问计数 usagecount，转到的块计数大于 0 就减一并跳过，计数为 0 的块被选中淘汰。淘汰的块如果是脏页，backend 就得**自己**把它写出去，这个苦力活发生在你的查询路径上，直接增加查询延迟。

```mermaid
flowchart TB
    A[backend 需要一个缓冲区] --> B{有空闲 buffer 吗}
    B -->|有| F[直接使用]
    B -->|没有| C[clock sweep 指针转圈]
    C --> D{usagecount 大于 0}
    D -->|是| E[计数减一 指针前进]
    E --> C
    D -->|否| G[选中牺牲块]
    G --> H{是脏页吗}
    H -->|是| I[backend 自己写出 延迟上升]
    H -->|否| J[直接复用]
```

bgwriter 的价值就在这里：它提前把冷脏页清出去、留出干净的缓冲区，backend 拿到的是现成的空位，不必在查询中兼职刷盘。我们在 PostgreSQL 16 容器里用 `pg_buffercache` 扩展看了一眼缓冲区的 usagecount 分布（clock sweep 的直接证据）：

```text
 usagecount | buffers
------------+---------
          0 |      27
          1 |      27
          2 |      17
          3 |      15
          4 |      16
          5 |      26
```

计数越高说明这个块越「热」，被淘汰的顺序就越靠后；分布在 0 到 5 之间，正是转圈减一和访问加一共同作用的结果。

## 三、四个参数：喂饱还是饿着这个保洁员

先看默认配置（实测输出）：

```sql
SELECT name, setting, unit FROM pg_settings WHERE name LIKE '%bgwriter%' ORDER BY name;
```

```text
          name           | setting | unit
-------------------------+---------+------
 bgwriter_delay          | 200     | ms
 bgwriter_flush_after    | 64      | 8kB
 bgwriter_lru_maxpages   | 100     |
 bgwriter_lru_multiplier | 2       |
(4 rows)
```

四个参数各司其职：

- `bgwriter_delay = 200ms`：每隔 200 毫秒唤醒一次；
- `bgwriter_lru_maxpages = 100`：每一轮最多写 100 个页，到达上限就休息（想禁用它就把这个值设为 0）；
- `bgwriter_lru_multiplier = 2`：预估系数，它拿「最近几轮实际被用掉的缓冲区数量」乘以这个系数来预估下一轮该写多少页，上限仍是 maxpages；
- `bgwriter_flush_after = 64`：一轮写出超过 64 个 8KB 页后主动触发一次 fsync，防止数据在 page cache 里积压太多，避免后面 checkpoint 阶段的 fsync 突刺。

调优思路很朴素：如果发现 bgwriter 干活不积极，就调大 `bgwriter_lru_maxpages` 让它每轮多写点，再配合 `bgwriter_lru_multiplier` 让预估更激进。

## 四、用 pg_stat_bgwriter 给它打分

衡量 bgwriter 干得好不好，看 `pg_stat_bgwriter` 视图。为了制造极端场景，我们把 shared_buffers 压到 1MB，插入 10 万行数据（约 6MB 表）再全表扫描三遍，逼着缓冲区疯狂换页（实测输出）：

```sql
SELECT checkpoints_timed, checkpoints_req, buffers_checkpoint, buffers_clean,
       maxwritten_clean, buffers_backend, buffers_backend_fsync, buffers_alloc
FROM pg_stat_bgwriter;
```

```text
 checkpoints_timed | checkpoints_req | buffers_checkpoint | buffers_clean | maxwritten_clean | buffers_backend | buffers_backend_fsync | buffers_alloc
-------------------+-----------------+--------------------+---------------+------------------+-----------------+-----------------------+---------------
                 0 |               1 |                  0 |            17 |                0 |            7298 |                     0 |          1437
```

这张「体检单」怎么读：

- `buffers_clean = 17`：bgwriter 自己写出的页数，本例中几乎没帮上忙；
- `buffers_backend = 7298`：后端进程被迫自己刷脏的页数，在这个极端配置下，保洁员还没扫到，查询进程就得亲自下场，写出去的页数是 bgwriter 的 400 多倍；
- `maxwritten_clean = 0`：bgwriter 因到达 lru_maxpages 上限而中途休息的次数，此值若长期很高，说明每轮配额不够；
- `buffers_alloc = 1437`：分配缓冲区的次数。

对健康系统的期望是反过来的：`buffers_clean` 应该远大于 `buffers_backend`，脏页尽量由 bgwriter 在后台提前写掉，backend 和 checkpoint 只兜底。如果 `buffers_clean` 远小于 `buffers_backend` 且 `maxwritten_clean` 居高不下，就按上一节的思路调参。

## 五、「误导人的 buffers_backend」与 PG17 的修正

`buffers_backend` 这个指标有个著名的坑：官方文档明确说它统计的是「backend 直接写出的缓冲区数」，而 **VACUUM 和 ANALYZE 的写入也被算在 backend 头上**。于是这个值偏高未必说明 bgwriter 懒，也可能只是 autovacuum 干活太勤，拿它直接推断「bgwriter 需要调参」很容易误判，所以官方称其 meaningless（无意义）。PostgreSQL 17 干脆把它和 `buffers_backend_fsync` 从视图里移除了（实测 PG17 的 pg_stat_bgwriter 只剩 4 列）：

```text
   column_name
------------------
 buffers_clean
 maxwritten_clean
 buffers_alloc
 stats_reset
(4 rows)
```

替代它的可观测性工具是 PostgreSQL 16 引入的 `pg_stat_io`：它按 backend_type（进程类型）、context（normal / bulkread / vacuum 等）把读写、淘汰、复用全部拆开，粒度细得多。同一实验环境下的实测输出：

```sql
SELECT backend_type, object, context, evictions, reuses, writes
FROM pg_stat_io
WHERE evictions > 0 OR reuses > 0 OR writes > 0
ORDER BY backend_type, context;
```

```text
    backend_type    |  object  | context  | evictions | reuses | writes
--------------------+----------+----------+-----------+--------+--------
 background worker  | relation | bulkread |        48 |   2874 |   1051
 background worker  | relation | normal   |       118 |        |     79
 background writer  | relation | normal   |           |        |     17
 client backend     | relation | bulkread |         0 |     20 |      0
 standalone backend | relation | normal   |         0 |        |   1022
(5 rows)
```

一眼就能看出分工：`background writer` 写了 17 页（对应 buffers_clean）；大量写入来自 `background worker`（这里是 autovacuum 的进程，bulkread 上下文，这正是旧指标 buffers_backend 里混进来的那部分）；真正的 `client backend` 也有自己的写入记录。哪类进程在刷脏、刷了多少，从此不再是一笔糊涂账。

## 小结

- bgwriter 每 200ms 醒一次，提前把 shared_buffers 的脏页 write 到 OS page cache，只写不 fsync；
- checkpoint 的 fsync 会跳过 bgwriter 已写出的页，两者分工抹平 IO 尖刺，压测 TPS 不再周期性跳水；
- 它同时给 clock sweep 腾出干净缓冲区，避免 backend 在查询路径上自己刷脏页、拉高延迟；
- 四个参数：delay 控节奏、lru_maxpages 控上限（设 0 可禁用）、lru_multiplier 控预估、flush_after 控 page cache 积压；
- 判断它干得好不好：buffers_clean 应远大于 buffers_backend，maxwritten_clean 不应居高不下；
- buffers_backend 混入了 VACUUM/ANALYZE 的写入，属于「误导人」指标，PG17 已移除，分析交给 pg_stat_io 按 backend_type 精确归因。

至此，写路径上的三个角色（backend、bgwriter、checkpoint）已经齐全。下一节我们把它们串起来，完整走一遍一条 SQL 从发出到落盘的写入与读取流程。

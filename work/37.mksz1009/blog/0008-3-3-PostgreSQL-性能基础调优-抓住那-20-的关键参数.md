---
disableNunjucks: true
title: "PostgreSQL 性能基础调优：抓住那 20% 的关键参数"
date: 2026-11-25 09:14:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 性能基础调优：抓住那 20% 的关键参数

PostgreSQL 出厂时的默认配置面向兼容性和通用场景，不会针对你的硬件和业务做优化。装完数据库后的第一步，就是按实际硬件与业务场景调整关键参数。这一节不碰复杂的内核级优化，只讲几个立竿见影的基础参数。按二八法则，80% 的性能收益往往来自这 20% 的关键配置。内存、Checkpoint、Vacuum、I/O 四组参数逐一说明，最后在容器里实测一遍「参数到底怎么改才生效」。

## 一、二八法则与两个生成工具

调优的世界很复杂，PG 有三四百个参数，但初学者不需要一上来就全啃，更不要盲目照搬别人的配置。两个工具能快速生成一份「足够好」的初始配置：

- **PGTune**（pgtune.leopard.in.ua）：在线配置生成工具。填入 PostgreSQL 版本（如 PG 17）、操作系统（Linux）、业务类型（OLTP、数据仓库、桌面应用、混合负载）、内存（如 64GB）、CPU（如 32 核）、预估连接数（如 300）、磁盘类型（SSD/SAN/HDD），点 Generate 即得一份参数。它支持两种落地方式：把参数复制到 postgresql.conf 末尾重启生效，或生成一组 ALTER SYSTEM 语句贴进 psql 一键执行。
- **Cybertec PostgreSQL Configurator**：更现代的图形化工具，可配置项更多，包括是否保留 WAL 日志回收、确保数据可靠、多少备库、多少连接等，同样按负载生成初始配置。

用哪个都行：先用工具生成基础配置，再按实际情况微调。落地时注意 postgresql.conf 的生效规则：**同一个参数以最后一次出现为准**，所以把生成的参数追加到文件末尾，并加一行注释标明来源（比如「以下由 PGTune 生成」），既生效又可追溯。

## 二、内存参数：第一优先级

```mermaid
mindmap
  root((基础调优 参数地图))
    内存
      shared_buffers 25%
      effective_cache_size 50至75%
      maintenance_work_mem 每GB 50MB
      work_mem 会话级设置
    Checkpoint
      checkpoint_timeout 15至30分钟
      completion_target 0.9 不动
      min与max_wal_size
    Vacuum 清理
      max_workers 5至10
      cost_limit SSD 1万 NVMe 2万
    IO 成本估算
      random_page_cost 调低
      seq_page_cost 基准值
```

这张图是四个参数组的全景，内存组最优先。

**shared_buffers** 是共享内存。PostgreSQL 是多进程架构，进程间通信基于共享内存，这个池子缓存表和索引的数据块，增删改查都在里面进行。默认 128MB 太小，经验法则是设置为服务器内存的 25% 左右：16GB 内存就设 4GB。为什么不是 80%、90%？因为 PG 是独特的「双缓存」架构：shared_buffers 是数据库自己绝对掌控的内存，操作系统还有自己的一套页缓存，两者各司其职，必须给操作系统留一份缓存。命中后减少的是磁盘 I/O。

**maintenance_work_mem** 是维护操作的私有内存：CREATE INDEX 建索引时的排序数据、VACUUM 清理操作都会用到。因为每个进程最多都可能占这么多，建议按每 GB 服务器内存给 50MB。

**work_mem** 是真正干活的工作内存：一条 SQL 执行时的计算、排序、哈希都在这里进行。全局设太大有风险：并发连接一多，内存被耗尽，数据库直接 OOM 崩溃。正确姿势是在会话级按需设置：`SET work_mem TO '8MB'` 只影响当前连接，其他会话保持默认值。内存不够时数据会溢出到磁盘，速度和内存不是一个量级，所以大查询才需要临时调大。

**temp_buffers** 供临时表使用；**effective_cache_size** 则最特殊：经验值是总内存的 50%-75%，但它并不是真实分配，只是一句「告诉优化器有多少缓存可用」的提示，影响的是数据库大脑在做执行计划决策时的判断。

## 三、Checkpoint 参数：系统的平稳压舱石

Checkpoint 的含义：把内存里的所有变更刷到磁盘上，保证数据一致性，每做一次，数据就多一重「万无一失」的保障。但它不能做得太频繁（每次都刷盘，业务压力大），也不能太久不做（崩溃恢复时更慢）。关键三个：

- `checkpoint_timeout`：两次检查点的时间间隔，默认 5 分钟；经验值 15 到 30 分钟；
- `checkpoint_completion_target`：控制检查点的写入节奏，取值 0 到 1。设 0.9 意味着把刷盘动作尽量摊在时间轴上平滑进行，而不是最后一波集中爆发，默认就是 0.9，不用动；
- `min_wal_size` / `max_wal_size`：WAL 日志积累到多少触发检查点，按业务量调整。

## 四、Vacuum 参数：让清理工人干活更顺

MVCC 机制让增删改查不断产生旧版本的「垃圾」数据，autovacuum 是负责自动清理的体系。相关参数：

- `autovacuum_max_workers`：清理工人数量，按 CPU 适当调大，32 核的机器设 5 到 10 都没问题；
- `autovacuum_launcher`：调度者，定时按业务情况创建 worker 去干活；
- `vacuum_cost_limit` / `autovacuum_vacuum_cost_limit`：清理是「有成本」的动作，这两个值控制成本预算。SSD 建议设到 10000，NVMe 等高端存储可以设到 20000。调整后 autovacuum 能更持续、更平滑地清理，垃圾得以及时回收。

## 五、I/O 成本估算：让优化器的大脑更懂硬件

优化器在执行 SQL 前要估算各条路径的成本。类比出行：从成都到北京，飞机金钱成本最高但时间最短，自驾时间最长但沿途舒适，选哪条路取决于你算重哪个成本。数据库同理，在索引扫描和顺序扫描之间做选择：

```mermaid
flowchart TD
    Q["SQL 到达优化器"] --> C{"估算各条执行路径的成本"}
    C --> I["索引扫描 按 random_page_cost 估算"]
    C --> S["顺序扫描 按 seq_page_cost 估算"]
    I --> W["选成本最低的执行计划"]
    S --> W
```

两个参数：`seq_page_cost` 是顺序扫描页的成本，默认 1，作为基准值不动；`random_page_cost` 是随机读取页的成本，默认 4，索引扫描对应的就是随机 I/O。在现代 NVMe 或高端 SSD 上，随机 I/O 已经很快，可以把 random_page_cost 调到 2 甚至 1.5。效果是让优化器对底层硬件的感知更清晰，生成更符合真实情况的执行计划——就像你手头宽裕时，坐飞机自然成了合理选项。

## 六、参数怎么改才生效：容器实测

工具生成配置只是第一步，「改了怎么生效」同样关键。下面在 PostgreSQL 16 容器里实测参数的三种状态与优先级（真实输出）：

```sql
SHOW shared_buffers;
SHOW work_mem;

SET work_mem TO '8MB';
SHOW work_mem;

ALTER SYSTEM SET work_mem = '16MB';
SELECT pg_reload_conf();

\c
SHOW work_mem;

ALTER SYSTEM RESET work_mem;
SELECT pg_reload_conf();

\c
SHOW work_mem;
```

```text
 shared_buffers
----------------
 128MB
(1 row)

 work_mem
----------
 4MB
(1 row)

SET
 work_mem
----------
 8MB
(1 row)

ALTER SYSTEM
 pg_reload_conf
----------------
 t
(1 row)

You are now connected to database "postgres" as user "postgres".
 work_mem
----------
 16MB
(1 row)

ALTER SYSTEM
 pg_reload_conf
----------------
 t
(1 row)

You are now connected to database "postgres" as user "postgres".
 work_mem
----------
 4MB
(1 row)
```

这条链路把三层含义全部演示到位：默认 `work_mem` 是 4MB，`SET` 之后当前会话变 8MB 且只影响本会话；`ALTER SYSTEM SET` 把配置写进 postgresql.auto.conf 并由 `pg_reload_conf()` 热加载（返回 t），重连（`\c`）后新会话读到 16MB；`ALTER SYSTEM RESET` 再还原回 4MB。结论清晰：**优先级为会话级设置 > ALTER SYSTEM 与配置文件**，而 shared_buffers 这类需要重新分配内存的参数即使 reload 也不会生效，必须重启实例，这也是 PGTune 生成结果里参数分两批执行的原因。

## 小结

- 二八法则：80% 性能收益来自 20% 关键参数；先用 PGTune / Cybertec Configurator 生成初始配置，再按业务微调，不照搬别人的配置。
- 内存四件套：shared_buffers 设内存的 25%（给操作系统页缓存留空间）；effective_cache_size 设 50%-75%（只是给优化器的提示，非真实分配）；maintenance_work_mem 每 GB 内存给 50MB；work_mem 全局保守、会话级按需调大。
- Checkpoint：timeout 从默认 5 分钟调到 15-30 分钟，completion_target 保持 0.9 让刷盘平滑，min/max_wal_size 按业务量调整。
- Vacuum：max_workers 按 CPU 调大（32 核设 5-10），cost_limit 在 SSD 上设 1 万、NVMe 上设 2 万，让清理持续平滑。
- I/O 成本：seq_page_cost 保持 1 作基准，NVMe/高端 SSD 上把 random_page_cost 从 4 调到 1.5-2，让优化器更懂硬件。
- 参数生效优先级：会话级 > ALTER SYSTEM/配置文件；改内存类参数要重启，改完记得验证。

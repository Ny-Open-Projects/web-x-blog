---
disableNunjucks: true
title: "PostgreSQL 文件系统与数据页结构：一行数据到底长什么样"
date: 2026-11-25 09:44:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 文件系统与数据页结构：一行数据到底长什么样

你是否好奇过：一条 `INSERT` 执行完后，数据在磁盘上到底变成了什么？为什么 PostgreSQL 读一块数据要经过两层缓存？索引为什么能「直接跳到」某一行？要回答这些问题，就得下到最底层，看文件系统之上的文件布局，以及承载一切表数据的基本单元：8KB 的数据页。下面先用 pageinspect 扩展把数据页「解剖」给你看（全部输出在 PostgreSQL 16 容器中实测），再解释这套结构背后的 I/O 模型；这些正是理解后面索引、MVCC、WAL 等章节的底层地基。

## PostgreSQL 必须跑在文件系统上

第一个要记住的前提：PostgreSQL **不支持裸设备**（raw device，即绕过文件系统直接读写磁盘块的方式），它必须架在一个具体文件系统之上，ext4、XFS、ZFS、Btrfs 都可以。这个决定是双刃剑：一方面把缓冲管理交给内核，实现简单可靠；另一方面，不同文件系统的特性差异会直接影响数据库表现。比如 ext4 处理海量小文件并不占优，而 PostgreSQL 一个大表恰恰会被切成大量 1GB 的段文件；社区长期维护着一份「PostgreSQL with File System」的对比测评，覆盖 ext4、XFS、ZFS、Btrfs 在批量加载、pgbench 只读/读写等场景下的 TPS 与延迟。通用结论是：多数场景下 XFS 和 ext4 是稳妥选择，ZFS 有自己的快照与压缩优势但性能通常偏低。选型时要结合自己的工作负载看数据，不要凭直觉。

## Buffer I/O 与「双缓存」问题

由于依赖文件系统，PostgreSQL 当前的 I/O 模型是 **Buffer I/O**：读数据块时先查自己的共享内存（shared buffer），找不到就去操作系统的 page cache（OS cache）找，还找不到才真正落到磁盘。数据块的完整路径如下：

```mermaid
graph LR
    A[SQL 读写请求] --> B{shared buffer 命中?}
    B -- 命中 --> C[直接返回]
    B -- 未命中 --> D{OS cache 命中?}
    D -- 命中 --> C
    D -- 未命中 --> E[磁盘数据文件]
    F[Buffer I/O 读写] -.经过 OS cache.-> E
    G[Direct I/O 读写] -.绕过 OS cache.-> E
```

这条链路带来一个著名争议点：**double buffer（双缓存）**。同一个数据块可能在 OS cache 里躺一份、在 shared buffer 里又躺一份，白白占用内存；内存吃紧时操作系统刷脏页，还会和数据库自身的刷盘节奏互相干扰。与之相对的 Direct I/O 则绕过 OS cache，直接在数据文件与数据库缓冲区之间传输。直到最新版本，PostgreSQL 对数据文件使用的仍然是 Buffer I/O：PG 16 引入了实验性的 Direct I/O 相关参数，PG 17 加入 Read Stream 预读框架，PG 18 又在推进 AIO（异步 I/O）。可以合理预期，未来几个大版本会正式落地 Direct I/O + AIO，届时双缓存问题才有望根治。

不过 OS cache 也有自己的价值：PostgreSQL 重启后 shared buffer 全部清空，但 OS cache 还在，读「刚写过」的热数据依然能命中内存而非磁盘；流复制场景中备库同样能借它加速。所以双缓存更多是带来运维与内存规划上的不便，并非一无是处。

## 数据页：8KB 的基本盘

PostgreSQL 中所有表数据都存放在固定大小的数据页（data page）里，默认 **8192 字节（8KB）**：这是编译期可调的（最小 4KB、最大 32KB），装好之后不可更改。一块页的内部布局是：页头、行指针区、空闲空间、元组数据区、特殊空间。用 pageinspect 直接看一块刚写入 5 行数据的页：

```sql
CREATE EXTENSION pageinspect;
CREATE TABLE demo (id int, note text);
INSERT INTO demo SELECT g, 'row_' || g FROM generate_series(1, 5) g;
SELECT lower, upper, pagesize, version FROM page_header(get_raw_page('demo', 0));
```

```text
 lower | upper | pagesize | version
-------+-------+----------+---------
    44 |  7992 |     8192 |       4
```

这组数字把页内结构讲得清清楚楚，对应到示意图就是：

```mermaid
graph TD
    PH[Page Header 页头 24字节] --> LP[Line Pointer 行指针区 从前向后增长]
    LP --> FS[Free Space 空闲空间]
    FS --> TU[元组数据区 从页尾向前增长]
    TU --> SP[Special Space 索引等访问方法专用]
```

- **页头**固定 24 字节（不足也按 24 对齐），记录页的 LSN（写入时间线）、校验和、上下界指针等元信息。`lower=44` 表示「已用区」的边界：24 字节页头 + 5 个 4 字节行指针 = 44；`upper=7992` 是元组数据的起始边界，两者之间的 7948 字节就是**空闲空间**。用 pg_freespacemap 验证：

```text
 pg_freespace
--------------
 (0,7936)
```

- **行指针（line pointer）**从页头之后、自前向后依次排列，每个指向一条元组的实际位置；**元组数据则从页尾向前倒着放**。看 `heap_page_items` 的输出能直观感受到这种「两头对进」：

```sql
SELECT lp, lp_off, lp_flags, t_ctid, t_xmin, t_xmax, t_infomask
FROM heap_page_items(get_raw_page('demo', 0)) ORDER BY lp;
```

```text
 lp | lp_off | lp_flags | t_ctid | t_xmin | t_xmax | t_infomask
----+--------+----------+--------+--------+--------+------------
  1 |   8152 |        1 | (0,1)  |    759 |      0 |       2306
  2 |   8112 |        1 | (0,2)  |    759 |      0 |       2306
  3 |   8072 |        1 | (0,3)  |    759 |      0 |       2306
  4 |   8032 |        1 | (0,4)  |    759 |      0 |       2306
  5 |   7992 |        1 | (0,5)  |    759 |      0 |       2306
```

行指针编号 lp 从 1 递增，而 lp_off（元组在页内的物理偏移）从 8152 递减到 7992：行指针往后长，数据往前挤，空闲空间夹在中间。顺序扫描的原理也随之清晰：挨个遍历行指针，顺着指针取出每条元组。表级参数 fillfactor（填充因子）控制一页预留给后续更新的空间比例，默认 100（插满才换下一页），OLTP 高更新场景常调成 80~90，让 UPDATE 尽量在本页内完成。

## ctid 与元组头：每一行随身携带的档案

再看元组本身。每一行数据前面都有约 23 字节的元组头（HeapTupleHeader），核心字段有：

- **t_ctid**：行标识，格式 `(块号, 行指针号)`。上面的输出里全是 `(0,x)`，表示这些行都在第 0 个数据块的第 x 个行指针上。它有两个用途：一是定位，索引扫描先在索引里命中键值，拿到 ctid 后直接跳到对应块的对应行；二是版本链，更新一行时旧版本的 ctid 会指向新版本，这是 MVCC 判断可见性的关键，后续章节展开。
- **t_xmin / t_xmax**：插入该行的事务 ID 与删除/更新它的事务 ID。实测里 5 行的 t_xmin 都是 759（同一个插入事务），t_xmax 为 0（从未被删除）。
- **t_infomask / t_infomask2**：属性位图。infomask2 的高位记录这行有几列，infomask 用一个个比特位标记「有没有 NULL、有没有变长字段、是否 HOT 更新」等属性。NULL 值在这里有个反直觉的细节：**它不占数据空间，只用一个比特位表示**。实测一组含 NULL 的行：

```sql
CREATE TABLE demo_null (a int, b text, c int);
INSERT INTO demo_null VALUES (1, 'x', NULL), (2, NULL, 3), (3, 'y', 5);
SELECT lp, t_ctid, t_infomask, t_bits
FROM heap_page_items(get_raw_page('demo_null', 0)) ORDER BY lp;
```

```text
 lp | t_ctid | t_infomask |  t_bits
----+--------+------------+----------
  1 | (0,1)  |       2051 | 11000000
  2 | (0,2)  |       2049 | 10100000
  3 | (0,3)  |       2050 |
```

三个字段 `a, b, c` 对应 t_bits 的前三个比特：第 1 行 c 为 NULL，所以位图是 `110`；第 2 行 b 为 NULL，位图是 `101`；第 3 行没有 NULL，干脆没有位图（infomask 里也没有 HEAP_HASNULL 标志）。位串后面的 `0` 是补齐对齐的结果。手工查位图太累，pageinspect 还提供了直接解码函数：

```sql
SELECT lp, t_infomask, t_infomask2,
       heap_tuple_infomask_flags(t_infomask, t_infomask2) AS decoded
FROM heap_page_items(get_raw_page('demo_null', 0)) ORDER BY lp;
```

```text
 lp | t_infomask | t_infomask2 |                         decoded
----+------------+-------------+----------------------------------------------------------
  1 |       2051 |           3 | ("{HEAP_HASNULL,HEAP_HASVARWIDTH,HEAP_XMAX_INVALID}",{})
  2 |       2049 |           3 | ("{HEAP_HASNULL,HEAP_XMAX_INVALID}",{})
  3 |       2050 |           3 | ("{HEAP_HASVARWIDTH,HEAP_XMAX_INVALID}",{})
```

一行代码就把比特位翻译成了人话：第 1 行含 NULL、含变长字段；第 2 行含 NULL；第 3 行只含变长字段（HEAP_XMAX_INVALID 表示删除事务标记无效，即这行仍是「活着」的最新版本）。元组头之后还可能有对齐补齐字节，最后才是真正的数据本体。

## 页大小怎么选：OLTP 求小，OLAP 求大

既然页大小是编译期选项（4KB~32KB），就存在「怎么选」的问题。社区有针对不同页大小、不同硬件（HDD/SSD）、不同负载的系统性测评，通用结论是：

- **OLTP**（高并发小事务、增删改查）：更小的页更合适。SSD 本身的原子读写单元就是 4KB 左右，4KB 页能减少写放大与无谓 I/O。
- **OLAP**（批量加载、大范围扫描）：更大的页更合适。32KB 页能显著提高顺序扫描与批量写入的吞吐。
- 默认的 8KB 是两者的折中；另外 PostgreSQL 优化器目前并不感知页大小对随机/顺序 I/O 成本的影响，所以页大小的影响要靠自己实测评估，而不是指望规划器自动适应。

## 小结

- PostgreSQL 不支持裸设备，必须运行在 ext4、XFS、ZFS 等文件系统之上，文件系统选型影响性能，XFS/ext4 是通用稳妥解。
- 当前 I/O 模型是 Buffer I/O：数据块在 shared buffer 和 OS cache 可能各存一份（double buffer）；PG 16/17/18 正通过实验性 Direct I/O、Read Stream、AIO 逐步演进。
- 数据页默认 8KB（编译期 4K~32K 可选），结构为：24 字节页头 → 行指针区（向前增长）→ 空闲空间 → 元组数据（从页尾向前增长）→ special space；顺序扫描就是遍历行指针。
- 每条元组前有元组头：t_ctid 定位（块号, 行指针号）并串联版本链，t_xmin/t_xmax 支撑 MVCC 可见性判断，t_infomask 系列是属性位图，NULL 只占一个比特而非真实空间。
- pageinspect（page_header / heap_page_items / heap_tuple_infomask_flags）配合 pg_freespacemap 是窥探底层的标准工具，理解这些结构是看懂索引、MVCC、WAL 的前提。

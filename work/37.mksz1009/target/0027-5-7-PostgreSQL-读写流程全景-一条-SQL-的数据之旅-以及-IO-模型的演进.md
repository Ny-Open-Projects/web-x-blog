---
disableNunjucks: true
title: "PostgreSQL 读写流程全景：一条 SQL 的数据之旅，以及 IO 模型的演进"
date: 2026-11-25 09:52:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 读写流程全景：一条 SQL 的数据之旅，以及 IO 模型的演进

前面几节我们分别拆解了 WAL、checkpoint 和 bgwriter，现在可以把它们串起来了：一条 SQL 写下的数据，究竟沿着怎样的路径落到磁盘？读一条 SQL，数据又如何回到内存？先给出 PostgreSQL 的双层缓存架构（Buffered IO，缓冲 IO），用实测证明一个有趣的事实：PostgreSQL 自己也说不清一次读到底是内存读还是磁盘读；然后沿版本演进的方向（read stream → 异步 IO → Direct I/O），看社区打算怎么解决双缓存的浪费。文中实验均在 PostgreSQL 16/18 容器中实测完成。

## 一、一张分层图：读写都要经过的两层缓存

PostgreSQL 的 IO 架构是典型的 Buffered IO 模型，从上到下分几层：

```mermaid
flowchart TB
    BE[client backend 会话进程 私有内存 work_mem 等]
    SM[共享内存 shared_buffers wal_buffers 锁区域]
    PC[OS page cache 页缓存]
    DC[disk cache 硬盘自带缓存]
    DS[物理存储 data files base 目录 表空间]
    BE --> SM
    SM --> PC
    PC --> DC
    DC --> DS
```

要点有四个：

1. **每个会话是一个 backend 进程**，拥有私有内存（排序、哈希用的 work_mem 等）；进程间通过共享内存协作，shared_buffers 里的数据页就是 5-3 节解剖过的 8KB 页结构，底层落在数据目录 base 下各库的文件里。
2. **所有读写默认都要穿过 OS page cache 这一层**，这就是「双缓存」：数据库缓存一层，操作系统缓存又一层。clock sweep（时钟扫描）负责 shared_buffers 的页面置换（带 usagecount 访问计数与 pin 保护），OS 则按自己的 LRU 管理页缓存。
3. WAL 的落盘方式由 `wal_sync_method` 参数控制（实测默认 `fdatasync`），决定 WAL 写入用哪种同步方式与 page cache 交互。
4. 置换与缓存层次决定了观测口径：一次数据读取，可能命中 shared_buffers，可能命中 OS cache，也可能穿透到硬盘缓存甚至物理盘。对 IOPS 做监控时，这些来源是混在一起的。

## 二、实测：PG 分不清逻辑读和物理读

其他数据库（如 Oracle）明确区分逻辑读/物理读。PostgreSQL 因为隔着一层 OS cache，**无法判断一个页面到底是从内存返回的还是从磁盘读的**：听起来是小事，实测一下就知道影响多大。先造一张 52MB（6667 个页）的表并做检查点，然后重启数据库、用 root 清空操作系统页缓存：

```bash
docker restart pg_blogtest_mksz1009        # 清空 shared_buffers
sync; echo 3 > /proc/sys/vm/drop_caches    # 清空 OS page cache（需 root）
```

冷热两次执行同一个全表扫描，看 `EXPLAIN (ANALYZE, BUFFERS)` 的输出（节选 Seq Scan 层）：

```text
-- 冷跑：shared_buffers 和 OS cache 都是空的
Parallel Seq Scan on t_big  (actual time=0.199..105.792 rows=33333 loops=3)
  Buffers: shared read=6667
Execution Time: 122.079 ms

-- 热跑：只隔了几秒
Parallel Seq Scan on t_big  (actual time=0.029..7.578 rows=33333 loops=3)
  Buffers: shared hit=96 read=6571
Execution Time: 12.382 ms
```

冷跑 122ms，真正穿透到磁盘，`read=6667` 名副其实。热跑只用了 12ms。但注意，统计上它仍然显示 `read=6571`！这些页显然不是从物理盘读的（十倍的速度差异摆在那里），而是 OS page cache 替 PG 挡住了磁盘访问，可统计上它们依然被记作「read」。这就是双缓存架构带来的观测盲区：PG 报告的「read」只表示「shared_buffers 没命中、向操作系统要了这一页」，至于这一页是 OS 缓存给的还是磁盘给的，数据库无从知晓。

## 三、写路径串联：三个角色一台戏

把前几节的角色放到一条时间线上，写路径就完整了：

```mermaid
sequenceDiagram
    participant BE as Backend 会话
    participant SB as shared_buffers
    participant WB as wal_buffers
    participant BW as bgwriter
    participant PC as OS page cache
    participant CK as Checkpoint
    participant DS as Disk
    BE->>WB: 追加 WAL 记录
    BE->>SB: 修改数据页 变脏
    BE->>WB: COMMIT 确保顺序落盘
    WB->>PC: write WAL
    BW->>PC: 周期性 write 脏页 打标记
    CK->>PC: write 剩余脏页
    CK->>DS: fsync 落盘 回收 WAL
```

backend 只管改内存和写日志，commit 时保证 WAL 顺序写盘；bgwriter 在后台提前把脏页搬到 page cache；checkpoint 最后统一 fsync 并回收日志。每一层职责在前面几节都验证过，这张图是它们的合体。

## 四、IO 模型的更迭：read stream、AIO 与 Direct I/O

PG 的 IO 框架长期只有同步 IO，社区正在分版本演进：

- **PG16**：引入 `pg_stat_io`，按进程类型细化 IO 可观测性（上一节的实测已经领教）；
- **PG17**：引入 read stream 读流框架，作为更高层的接口，兼容现有 buffer 体系；
- **PG18**：引入异步 IO（AIO，Asynchronous IO）基础设施。实测 PG18 容器：

```sql
SHOW io_method;   -- worker
SELECT name, setting FROM pg_settings WHERE name LIKE 'io_%' ORDER BY name;
```

```text
         name         | setting
----------------------+---------
 io_combine_limit     | 16
 io_max_combine_limit | 16
 io_max_concurrency   | 64
 io_method            | worker
 io_workers           | 3
(5 rows)
```

`io_method` 可以选择 worker（专用 IO 工作进程）等方式，把 IO 从会话进程中剥离、异步执行，降低响应时间。而再往后的目标，就是 **Direct I/O（直接 IO）**：预计在后续版本落地，届时 PG 将彻底绕开 page cache 这一层。

为什么需要 Direct I/O？三个理由：其一，**避免双缓存浪费**，同一份数据在数据库缓存和 OS 缓存各存一份；其二，**OS 不懂数据库**：它只知道按 LRU 机械地换页，不知道哪些块正被 pin 住、哪些是热点，而 clock sweep 知道；其三，**避免刷脏抖动**，OS 的 writeback 时机不受数据库控制，Direct IO 可以用 DMA 直接与存储设备交换数据，省掉「PG 缓存 → 内核缓存」的 CPU 拷贝。

Direct I/O 写起来是什么样？看一段在 ext4 上实测通过的 C 代码（Linux）：

```c
#define _GNU_SOURCE 1 /* O_DIRECT 需要 _GNU_SOURCE 才会暴露 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>
#include <fcntl.h>
#include <unistd.h>

#define BUF_SIZE 4096

int main(void)
{
    unsigned char *buf;
    int fd, ret;

    /* O_DIRECT 要求缓冲区与扇区对齐，用 posix_memalign 分配 4096 对齐内存 */
    ret = posix_memalign((void **)&buf, 4096, BUF_SIZE);
    if (ret) {
        perror("posix_memalign failed");
        exit(1);
    }
    memset(buf, 'c', BUF_SIZE);

    fd = open("direct_io_data", O_RDWR | O_DIRECT | O_CREAT, 0644);
    if (fd < 0) {
        perror("open direct_io_data failed");
        exit(1);
    }

    ret = write(fd, buf, BUF_SIZE);
    if (ret < 0) {
        perror("write aligned failed");
        exit(1);
    }
    printf("aligned write ok: %d bytes\n", ret);

    /* 故意用未对齐的长度 517 再写一次，验证 O_DIRECT 的对齐要求 */
    ret = write(fd, buf, 517);
    if (ret < 0) {
        printf("unaligned write failed as expected: %s\n", strerror(errno));
    } else {
        printf("unaligned write unexpectedly ok: %d bytes\n", ret);
    }

    /* 回读验证数据确实落到了存储上 */
    memset(buf, 0, BUF_SIZE);
    ret = pread(fd, buf, BUF_SIZE, 0);
    if (ret < 0) {
        perror("pread failed");
        exit(1);
    }
    printf("read back ok: %d bytes, first char = %c\n", ret, buf[0]);

    free(buf);
    close(fd);
    return 0;
}
```

真实运行结果（gcc 14.2，ext4 文件系统）：

```text
aligned write ok: 4096 bytes
unaligned write failed as expected: Invalid argument
read back ok: 4096 bytes, first char = c
```

两个坑都被实测验证：缓冲区必须用 `posix_memalign` 按 4096（而不是 512）对齐分配；写入长度必须是对齐长度的整数倍，写 517 字节直接返回 `Invalid argument`（EINVAL）。另外还有个经典疑问：Direct IO 还需要 fsync 吗？数据确实绕过了 page cache 直接下发，但文件系统元数据仍可能缓存，正式场景中 fsync 依然建议保留。这些约束也解释了为什么 PG 社区把 Direct I/O 排在 AIO 之后：没有异步 IO 兜住请求并发，直写磁盘的同步等待会很难受。

## 小结

- PG 是 Buffered IO 双缓存架构：backend 进程私有内存 → 共享内存 → OS page cache → 磁盘缓存 → 物理盘，WAL 落盘方式由 `wal_sync_method` 控制；
- PG 没有 Oracle 式的逻辑读/物理读之分：EXPLAIN 里的 shared read 可能来自 OS cache，实测同一查询 122ms 与 12ms 都是「read=6667」量级；
- 写路径是三台戏：backend 写 WAL + 脏页，bgwriter 提前搬运，checkpoint 统一 fsync 并回收 WAL；
- IO 演进路线：PG16 pg_stat_io → PG17 read stream → PG18 AIO 基础设施（io_method=worker）→ 未来 Direct I/O；
- Direct I/O 的价值在于砍掉双缓存、让懂数据的 clock sweep 而不是 LRU 管内存、消除 OS 刷脏抖动；代价是对齐约束（实测 EINVAL）与更高的实现复杂度。

至此，从一条 SQL 的写入到落盘、再到读回的完整链路已经打通。接下来进入事务章节：PG 靠什么给并发访问的多个会话一份「各自看不到彼此中间状态」的承诺？答案从 ACID 与 MVCC 开始。

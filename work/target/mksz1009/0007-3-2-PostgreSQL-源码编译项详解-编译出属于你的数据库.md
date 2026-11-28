---
disableNunjucks: true
title: "PostgreSQL 源码编译项详解：编译出属于你的数据库"
date: 2026-11-25 09:12:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 源码编译项详解：编译出属于你的数据库

上一节说过，源码编译的最大灵活性来自 `./configure` 的编译项：同样一份源码，可以编译出带调试符号的内核分析版、开启 JIT 加速的性能版，甚至改变底层存储结构大小的定制版。这一节把常见编译项按类别讲透：路径类、功能类、禁用类、开发调试类、存储尺寸类，再补上编译器 CFLAGS 的调试配方和 PGO 优化。读完你会明白：RPM 包只是「一种固定配方的成品」，源码编译则让你按场景生成自己的版本。

## 一、configure 的全貌与目录类选项

先看课程给出的源码编译模板命令：

```bash
./configure --config-cache
  --prefix=/usr/local/pgsql/pg-install
  --enable-debug --enable-depend --enable-cassert --enable-tap-tests
  --with-pgport=65432
```

所有编译项都可以在官方文档的 configure options 一节查到，也可以 `./configure --help` 直接看。文档按功能分成三大块：installation locations（安装位置）、features（可选特性）、developer options（开发选项）。

路径类选项控制「装完之后文件在哪」：`--prefix` 是所有文件的根安装目录；`--exec-prefix` 管架构相关文件（库、可执行文件）；`--bindir`、`--sysconfdir`、`--libdir` 分别指定可执行文件、配置文件、库文件与动态模块的目录。原则上这些目录结构可以自由调整，但一般不推荐乱改，可能破坏程序的可迁移性，导致模块找不到库和头文件，某些目录变化甚至会使安装不可重定位。日常只需指定 `--prefix` 就够了；`--with-pgport` 则直接把默认端口（5432）换成你想要的值，比如演示中的 65432。

## 二、功能类选项：给数据库装上「外挂」

`--with-*` 系列在编译期把可选能力编进二进制：

- `--enable-nls`：启用本地化，让提示与错误信息支持多种语言；
- `--with-perl`、`--with-python`、`--with-tcl`：支持 PL/Perl、PL/Python、PL/Tcl 服务端编程语言，也就是用数据库自己的编程语言在服务端写代码；
- `--with-llvm`：启用 LLVM JIT，运行时把表达式等热点代码即时编译成机器码加速执行，前提是系统已安装 LLVM；
- `--with-lz4`、`--with-zstd`：接入两种现代压缩算法，WAL 与数据压缩可以选用；
- `--with-ssl=openssl`：启用加密连接。不开启时客户端与服务端之间是明文传输，抓包就能嗅探出你查了哪张敏感表、结果里有哪些身份证号；开启 SSL 后传输全程加密；
- `--with-gssapi`、`--with-ldap`：接入企业级身份认证体系；
- `--with-uuid=ossp`：提供 UUID 生成函数（那种全局独一无二的字符串标识）；
- `--with-libxml`：让数据库支持 XML 类型及相关功能；
- `--with-libcurl`：PostgreSQL 18 新增的可选依赖，供需要发起网络请求的场景使用。

## 三、禁用类选项：知道自己关掉了什么

`--without-*` 系列是反向操作，风险在于「关掉的能力回头看不清」：

- `--without-icu`：不构建 ICU 支持。ICU 是国际化组件，负责不同语言环境下的字符比较与排序规则，关掉会削弱国际化能力；
- `--without-readline`：禁用 readline。后果很直接：psql 里不能用上下键翻历史命令、没有交互式编辑，长期用命令行的人建议保留；
- `--without-zlib`：禁用压缩。pg_dump、pg_restore 等工具依赖的压缩能力会随之受限。

## 四、开发调试选项：打造「调试友好」版本

developer options 主要服务于源码开发、调试、测试与性能分析，一般不建议在生产开启（除非要分析数据库崩溃原因）：

- `--enable-debug`：调试的基础。它在编译出的可执行文件里保留符号信息，GDB 才能定位到具体哪一行代码、观察变量；代价是二进制变大、运行效率略有下降；
- `--enable-cassert`：启用断言。在「不该发生的条件」处插入检查，开发测试阶段能捕获错误路径、暴露内部数据结构的不一致，对揪出隐蔽 bug 很有帮助，但同样有开销；
- `--enable-tap-tests`：支持 TAP 测试框架；`--enable-depend` 打开自动依赖追踪，修改头文件或源文件后，make 自动判断哪些目标需要重建；
- `--enable-dtrace`：动态跟踪。它像在水龙头上装了个过滤器：水流（执行流）每次经过，过滤器里你定义的逻辑就会被执行。配合 Linux 上的 SystemTap，不改一行代码就能追踪函数调用、锁竞争、I/O 延迟、数据块访问与 WAL 写入情况。

除了 configure 选项，编译器层面的 CFLAGS 同样关键，调试场景的经典配方是：

```bash
make CFLAGS="-O0 -ggdb -g3 -fno-omit-frame-pointer"
```

`-O0` 关闭编译器优化，否则调试时会看到费解的现象：走的代码路径和源码逻辑对不上，变量被编译器悄悄省掉；`-ggdb -g3` 生成最完整的调试信息（包括宏定义），适合深入内核追踪；`-fno-omit-frame-pointer` 保留栈帧信息，让 GDB 的 backtrace 更准确。这套配方编译出来的版本，断点、单步、变量观察一应俱全，专为源码阅读与二开设计。

```mermaid
flowchart LR
    A["configure 调试选项"] --> B["调试友好版 PostgreSQL"]
    A1["enable-debug"] --> A
    A2["enable-cassert"] --> A
    A3["enable-dtrace"] --> A
    C["CFLAGS 调优"] --> B
    C1["-O0 关闭优化"] --> C
    C2["-ggdb -g3 全量调试信息"] --> C
    C3["-fno-omit-frame-pointer"] --> C
    B --> D["GDB 断点与单步"]
    B --> E["SystemTap 动态探针"]
```

上图就是「调试友好版」的完整配方：configure 开关加上 CFLAGS 双管齐下，产出专供 GDB 断点与 SystemTap 探针的版本。

## 五、编译期定死的存储尺寸：块大小与段大小

有三组参数在编译时定死、运行期永久不可改，它们直接决定底层存储的物理形态：

- `--with-segsize`：段文件大小，默认 1GB 一个文件。一张 20GB 的表在磁盘上会被切成 20 个段文件，文件名前缀是表的 OID（类似表的身份证号），后缀用 `.1`、`.2` 区分，所有段文件共同组成整表数据。某些文件系统对超大单文件支持不好，可以把段调大，常见推荐 5GB 或 10GB；但调小也不行，1GB 表变一百个小文件，对海量小文件不友好的文件系统同样难受；
- `--with-blocksize`：数据块大小，默认 8KB，最大 32KB。数据块是 PostgreSQL 读写和刷盘的最小原子单位，就像买菜的菜篮子，篮子多大决定一次能装多少，数据库每次必定读一整块、写一整块，不存在读半个块的操作；
- `--with-wal-blocksize`：WAL 日志的块大小，默认同样是 8KB。

这些编译期常量在运行期只是只读展示。在 PostgreSQL 16 官方镜像里实测（Docker）：

```sql
SHOW block_size;
SHOW wal_block_size;
SHOW segment_size;

CREATE TABLE seg_demo (id int);
INSERT INTO seg_demo SELECT generate_series(1, 1000);

SELECT pg_relation_filepath('seg_demo') AS file_path,
       pg_relation_size('seg_demo') AS bytes;
```

真实运行结果：

```text
 block_size
------------
       8192
(1 row)

 wal_block_size
----------------
          8192
(1 row)

 segment_size
--------------
 1GB
(1 row)

  file_path   | bytes
--------------+-------
 base/5/16384 | 40960
(1 row)
```

8192 就是默认的 8KB 块大小，段大小 1GB；`base/5/16384` 正是前面讲的命名规则：`base` 是数据目录下的默认表空间，`5` 是 postgres 数据库的 OID，`16384` 是 seg_demo 这张表的 OID。1000 行数据占 40960 字节，恰好 5 个 8KB 数据页，真实对应了「块是读写基本单位」的说法。

改块大小不是无脑的事。一是上下游兼容：备份工具 pgBackRest 只支持 8KB 块的集群，换成其他块大小它直接不认；二是负载匹配：官方性能报告（Postgres Vision 2022）按块大小对比了 read-only 与 read-write 负载的 TPS，结论是：短平快的 OLTP 事务型负载小块更佳，大数据量的 OLAP 分析型负载块越大越好。这也是为什么 Greenplum 这类以分析见长的数据库默认就用 32KB 块。做内核研究或特殊硬件适配时，这些选项才有用武之地，普通用户用默认值即可。

## 六、PGO：不改一行代码的性能提升

编译器的最后一张牌是 PGO（Profile-Guided Optimization，按性能轮廓优化）：第一次编译时编译器会在运行期收集一段真实 workload 的信息，第二次编译时利用这些信息做分支预测、函数布局等优化，相当于对未来的执行路径有了「提前感知」。有人实测过，不修改任何代码、仅用 PGO 重新编译，PostgreSQL 在特定负载下就能提升 10% 甚至更多的性能。对于追求榨干硬件潜力的高性能部署场景，这是源码编译独有的福利，RPM 包的固定配方里没有这个选项。

## 小结

- 编译项分五类：路径类（一般只动 --prefix）、功能类（ssl 加密、llvm JIT、服务端编程语言、lz4/zstd）、禁用类（icu/readline/zlib 关掉都有实际代价）、开发调试类（debug/cassert/dtrace）、存储尺寸类（blocksize/segsize）。
- 调试配方两条腿：configure 的 --enable-debug --enable-cassert --enable-dtrace，加 CFLAGS 的 -O0 -ggdb -g3 -fno-omit-frame-pointer，产出断点单步变量观察全可用的版本。
- 块大小、段大小、WAL 块大小编译期定死：默认 8KB/1GB/8KB，实测 SHOW 与表文件路径 base/5/16384 互相印证；改块大小要过 pgBackRest 兼容性这关，OLTP 宜小块、OLAP 宜大块。
- PGO 证明编译本身也是性能优化手段：不改代码、特定负载提升 10% 以上。
- 源码编译的核心价值：同一份源码，按场景生成不同风格、不同能力的数据库版本。

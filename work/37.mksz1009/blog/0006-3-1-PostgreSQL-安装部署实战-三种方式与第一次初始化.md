---
disableNunjucks: true
title: "PostgreSQL 安装部署实战：三种方式与第一次初始化"
date: 2026-11-25 09:10:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 安装部署实战：三种方式与第一次初始化

从这一篇起正式进入实操篇。安装是接触 PostgreSQL 的第一步，也是很多人卡住的第一关。这一篇把三条安装路线讲透：RPM 离线安装（生产环境标准姿势）、Yum 在线安装（测试环境最快路径）、源码编译安装（内核调试专属），再把 `initdb` 初始化数据目录这条链路从零到报错定位完整跑一遍。所有初始化与启动命令都在 PostgreSQL 16 容器中实测，读完你可以照着在任意 Linux 环境复现。

## 一、三种安装方式，先选对再动手

```mermaid
flowchart TD
    A["需要安装 PostgreSQL"] --> B{"部署环境是什么"}
    B -->|"生产环境 内网隔离"| C["RPM 离线安装"]
    B -->|"开发测试 可联网"| D["Yum 在线安装"]
    B -->|"内核调试 深度定制"| E["源码编译安装"]
    C --> F["libs 客户端 server contrib 依次安装"]
    E --> G["configure 指定目录与编译选项"]
```

上图是选型决策：环境决定路线。三种方式的定位一句话说清：RPM 离线安装稳定可控，是生产环境最推荐的方式；Yum 在线安装自动处理依赖、最简便，适合联网的测试与开发环境；源码编译安装最灵活、最底层，适合内核开发、调试和深度定制。

| 方式 | 优点 | 局限 | 适用场景 |
|---|---|---|---|
| RPM 离线安装 | 稳定可靠，不依赖网络，可精细控制版本、扩展、依赖 | 需要自己处理安装顺序 | 大多数企业生产环境（内网） |
| Yum 在线安装 | 自动解决依赖，复制几条命令即可 | 必须联网，网速不可控 | 开发、测试环境 |
| 源码编译安装 | 自定义数据块大小、目录、端口、编译项，带调试符号 | 需处理依赖与编译工具链 | 内核开发、调试、定制功能、开发插件 |

## 二、RPM 离线安装：生产环境的标准姿势

在 PGDG 官网下载页选择 Linux 发行版（如 Rocky Linux 8），点 Direct RPM download 进入对应版本的二进制包列表。有四个包是必须安装的：

- `postgresql18-libs`：客户端共享库，通常会被自动依赖安装；
- `postgresql18`：客户端工具与基础库文件（不包含服务端）；
- `postgresql18-server`：服务端，包括二进制文件、initdb 初始化工具和 systemd 启动脚本；
- `postgresql18-contrib`：官方扩展合集，著名的 pg_stat_statements 等都来自这里。

离线安装有严格的顺序：先 libs，再客户端，再 server，最后 contrib。顺序错了就会报 `Failed dependencies`，缺哪个就先补装哪个。另有两个推荐包：`postgresql18-devel` 提供 C 语言头文件，编译 PostGIS、TimescaleDB 这类第三方扩展时必须用到，不装后面装插件就会报错；`postgresql18-docs` 则把 HTML 格式官方文档装进本机，离线查阅很方便。核心安装命令如下（出自 PGDG 官方下载页的标准流程）：

```bash
# 上传四个 RPM 包后，按依赖顺序安装
rpm -ivh postgresql18-libs-*.rpm
rpm -ivh postgresql18-*.rpm
rpm -ivh postgresql18-server-*.rpm
rpm -ivh postgresql18-contrib-*.rpm
```

RPM 方式默认装在 `/usr/pgsql-18` 下（bin、lib、doc 等子目录）。接下来配置环境变量：把 bin 目录加进 PATH，把 lib 目录加进动态库搜索路径 LD_LIBRARY_PATH，然后 source 生效，`which psql` 能正确显示 `/usr/pgsql-18/bin/psql` 就说明客户端就绪。

```bash
export PATH=/usr/pgsql-18/bin:$PATH
export LD_LIBRARY_PATH=/usr/pgsql-18/lib
source ~/.bash_profile
```

## 三、Yum 在线安装：最快拉起测试环境

Yum 方式的全部操作就是「复制、执行」：在 PGDG 仓库页面选好发行版（RHEL、Rocky、AlmaLinux、Fedora）、版本和架构，页面上直接给出几条命令，傻瓜式执行即可，依赖关系全自动处理。以 RHEL 8 装 PostgreSQL 18 为例：

```bash
# 安装 PGDG 仓库源
dnf install https://download.postgresql.org/pub/repos/yum/reporpms/EL-8-x86_64/pgdg-redhat-repo-latest.noarch.rpm
# RHEL 8 需要禁用自带的 postgresql 模块
dnf -q module disable postgresql
# 安装服务端并初始化、启动
dnf install postgresql18-server
/usr/pgsql-18/bin/postgresql-18-setup initdb
systemctl enable --now postgresql-18
```

前提只有一个：网络环境 OK。这也正是它的局限：企业生产环境通常不允许联网，所以 Yum 方式主要用于开发与测试环境。

## 四、源码编译安装：为内核调试而生

想研究内核源码、启用默认未开启的编译选项、定位疑难问题的代码路径，就得用源码安装。安装包从官网 Source code 一列下载 tar.gz，只有约 27 MB，相比动辄上 GB 的商业数据库要小巧得多。

先备齐依赖：gcc、readline-devel、zlib-devel，以及 flex 和 bison，这两个是词法分析和语法分析的基础工具，PostgreSQL 解析 `SELECT * FROM test` 这类 SQL 字符串，靠的就是它们生成的解析器，环境里缺了必须先用 Yum 或 RPM 补上。然后四步走：

```bash
tar xzf postgresql-18.tar.gz
cd postgresql-18
./configure --prefix=/usr/pgsql-18 --enable-debug
make -j8
make install
```

几个关键点：`--prefix` 指定安装目录；`--enable-debug` 在编译时加上 `-g` 调试符号，让 GDB 能观察代码运行流程、看清函数走了哪些路径；内核开发还会用到 `--enable-cassert`（断言）和 `--enable-tap-tests` 等选项；`make -j8` 利用多核并行编译。编译项远不止这些，下一节会专门展开。

源码安装与 RPM 的一个直观区别：装完的目录里多出了 `include/`，全部头文件都在。RPM 安装要装 devel 包才有头文件，源码安装天生自带，所以编译第三方插件不会缺东西。另外源码安装不会自动创建系统用户，需要手动 `useradd postgres`，然后同样配置 PATH 与 LD_LIBRARY_PATH 环境变量。

## 五、initdb：把数据目录从零建起来

无论哪种方式装好，得到一个可用实例都要靠 initdb。常用参数如下：

| 参数 | 含义 |
|---|---|
| `-A` | 默认认证方式（如 trust、md5、scram-sha-256） |
| `-D` | 数据目录，初始化后的数据文件都放在这里 |
| `-E` | 编码，常用 UTF8 |
| `-k` | 开启数据页校验和（page checksums） |
| `-U` | 超级用户名（默认 postgres，可自定义） |
| `-W` | 强制提示输入超级用户密码 |
| `-X` | 指定 WAL 日志的独立目录 |
| `--no-clean` | 初始化报错时不清理目录（排障用） |

两个注意点：数据目录权限必须是 0700，这是 PostgreSQL 的硬性要求；`-k` 开启页校验和后，每次读数据块都会计算校验并与存储的校验值比对，磁盘静默损坏或写入中断导致的数据块损坏都能被发现。代价是约 3% 的性能损耗，换来对潜在数据损坏的预防，这个交换是值得的。初始化完成后，`pg_ctl -D 数据目录 start` 启动实例，`psql -U 用户名 -d 数据库名` 即可登录。

## 六、容器里实测一遍完整链路

Rocky 虚拟机的 RPM 流程无法在每台读者机器上原样复现，但 initdb 到启动再到排错的这条核心链路可以用 Docker 完整实测（PostgreSQL 16，流程对 18 完全一致）。容器内用 postgres 用户身份执行：

```bash
docker run --rm --name pg_blogtest -e POSTGRES_PASSWORD=pw123456 -d postgres:16
docker exec pg_blogtest su postgres -c "initdb -D /tmp/pg16data -k"
docker exec pg_blogtest su postgres -c "pg_ctl -D /tmp/pg16data -l /tmp/pg16.log -o '-p 5433' start"
```

initdb 的真实输出（节选）：

```text
The database cluster will be initialized with locale "en_US.utf8".
The default database encoding has accordingly been set to "UTF8".
Data page checksums are enabled.
creating directory /tmp/pg16data ... ok
creating configuration files ... ok
running bootstrap script ... ok
performing post-bootstrap initialization ... ok
syncing data to disk ... ok

Success. You can now start the database server using:
    pg_ctl -D /tmp/pg16data -l logfile start
```

`Data page checksums are enabled.` 正是 `-k` 参数生效的标志；输出末尾还给出了启动命令提示，同时警告默认使用 trust 认证，正式环境要用 `-A` 指定更严格的认证方式。pg_ctl 的真实输出只有两行：

```text
waiting for server to start.... done
server started
```

接着连上这个实例（端口 5433），做一次「主键冲突」实验：建表、插入 id=1、再插入重复的 id=1，然后用 psql 的 `\errverbose` 元命令放大最近一次报错的信息：

```sql
CREATE TABLE demo (id int PRIMARY KEY, note text);

INSERT INTO demo VALUES (1, 'first');

INSERT INTO demo VALUES (1, 'duplicate');

\errverbose
```

真实运行结果：

```text
INSERT 0 1
ERROR:  duplicate key value violates unique constraint "demo_pkey"
DETAIL:  Key (id)=(1) already exists.
ERROR:  23505: duplicate key value violates unique constraint "demo_pkey"
DETAIL:  Key (id)=(1) already exists.
SCHEMA NAME:  public
TABLE NAME:  demo
CONSTRAINT NAME:  demo_pkey
LOCATION:  _bt_check_unique, nbtinsert.c:666
```

普通报错只告诉你「违反了唯一约束」，而 `\errverbose` 把 SQLSTATE（23505）、出错的模式/表/约束都摊开，最关键的是最后一行 LOCATION，它直接给出内核源码位置：函数 `_bt_check_unique`，文件 `nbtinsert.c` 第 666 行。这正是 B-tree 插入时校验唯一性的那段代码。有了它，内核排障就有了抓手：`gdb postgres <主进程pid>` attach 上去，`break _bt_check_unique` 设断点，再触发一次重复插入，进程就会停在断点处，用 `bt` 看调用栈即可顺藤摸瓜。这套「errverbose 定位 → GDB 断点 → bt 分析」的流程，配合 enable-debug 编译出的调试符号，就是 GDB、VSCode、SystemTap 三大调试工具中 GDB 的最典型用法；SystemTap 则以探针方式监控内核动作，比如 `probe process("/usr/pgsql-16/bin/postgres").mark("transaction_start")` 可以打印每个事务与查询的开始、提交事件。用完记得清理：`docker rm -f pg_blogtest`。

## 小结

- 三种安装方式按环境选：生产内网用 RPM 离线（libs → 客户端 → server → contrib 按顺序），联网测试用 Yum（自动依赖、复制执行），内核调试用源码编译（--prefix 定目录、--enable-debug 带符号）。
- RPM 必装四包：libs、postgresql18、server、contrib；编译第三方扩展还要补 devel 头文件包，源码安装则天生自带 include 目录。
- initdb 两个高频坑：数据目录权限必须 0700；`-k` 开页校验和防磁盘静默损坏，约 3% 性能损耗换数据安全，值得开启。
- 排障三板斧实测有效：`\errverbose` 直接给出 SQLSTATE 与内核代码位置（实测定位到 nbtinsert.c:666 的 _bt_check_unique），GDB 断点 + bt 调用栈顺藤摸瓜，SystemTap 探针监控事务与查询。
- 掌握三种安装方式，就能在任何环境里快速搭出自己的 PostgreSQL。

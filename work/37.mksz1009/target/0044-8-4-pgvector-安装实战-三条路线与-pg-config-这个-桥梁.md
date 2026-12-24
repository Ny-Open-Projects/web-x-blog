---
disableNunjucks: true
title: "pgvector 安装实战：三条路线与 pg_config 这个「桥梁」"
date: 2026-11-25 10:26:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# pgvector 安装实战：三条路线与 pg_config 这个「桥梁」

PG 生态里有上千个扩展，装一个插件曾经意味着处理一堆依赖，直到社区出现了扩展包管理器。这一节讲透 pgvector（PG 官方推荐的向量扩展，支持高维向量存储、相似度计算与向量索引）的三条安装路线：包管理器一键安装、源码编译、离线 RPM 包；并正面拆解源码路线最经典的两个坑：权限不足与「pg_config command not found」。PGDG 包管理器路线、CREATE EXTENSION 与建表验证均在 PostgreSQL 16 容器中实测，源码路线的关键命令与报错来自课程演示。

## 一、三条安装路线对比

| 路线 | 命令形态 | 适用场景 | 特点 |
|---|---|---|---|
| 扩展包管理器（pig） | `pig repo add pgdg` + `pig ext install pgvector` | 快速部署、不想折腾依赖 | 自动拉取依赖（llvm、python 等），支持 PG 13~17，也可指定版本 |
| 源码编译 | `git clone --branch v0.8.1 ... && make && make install` | 需要特定版本、环境无审批渠道 | 最通用最灵活，但要自己处理依赖与 pg_config |
| RPM/离线包 | 预先下载好依赖包安装 | 企业生产、内网离线环境 | 需提前把 llvm、git 等依赖备齐 |

pig 是面向 PG 扩展的开源包管理器，把「yum 装软件」的体验带到了扩展世界：`pig repo add pgdg` 添加仓库，`pig ext install pgvector` 一条命令完成安装，依赖（llvm 运行时、python 绑定等）自动带上，这正是传统方式最磨人的部分。

**实测走的是同一思想的 Debian 路线（PGDG 软件源）**，在 PostgreSQL 16 容器内：

```bash
apt-get install -y postgresql-16-pgvector
```

PGDG 是 PostgreSQL 官方维护的 apt/yum 软件源，包名里带着大版本号（`postgresql-16-pgvector` 对应 PG 16）：装哪个大版本的数据库，就装对应版本的扩展包，两者天然对齐，不会出现扩展与服务器版本错配的尴尬。包管理器路线还有一层兜底价值：文件落位全部有账可查，`dpkg -L postgresql-16-pgvector` 能列出每一个安装文件，将来升级、卸载都清清爽爽，不会在系统里留下散装文件。

装完的验证三部曲（实测输出）：

```sql
CREATE EXTENSION vector;

\dx vector
--  Name  | Version | Schema |                     Description
-- vector | 0.8.7   | public | vector data type and ivfflat and hnsw access methods

SELECT name, default_version, installed_version
FROM pg_available_extensions WHERE name = 'vector';
--  vector | 0.8.7 | 0.8.7
```

第一张向量表随之而来，与建普通表毫无区别，只是列类型换成 `vector(维度)`。实测建一张 1300 维的表并插入一条向量（维度用子查询拼接生成）：

```sql
CREATE TABLE test (id int, v vector(1300));
INSERT INTO test (id, v)
SELECT 1, ('[' || string_agg(round(random()*100)::int::text, ',') || ']')::vector
FROM generate_series(1, 1300);

\d test
--  Column |     Type
--  id     | integer
--  v      | vector(1300)
```

这里值得停一下：`CREATE EXTENSION` 做的事，是把 `share/extension/` 下的 `vector.control` 与 SQL 脚本读进来，在当前库里创建 vector 类型、距离操作符和相关函数；真正干活的 `vector.so` 则躺在 pkglibdir 目录，第一次用到时才被加载。也就是说，包管理器、源码编译、RPM 三条路线不管怎么走，最终都收敛到同一组文件落位，数据库层面的交付动作只有一句 `CREATE EXTENSION`。这条「殊途同归」的性质还有个实用推论：扩展是按库安装的，换一个数据库要重新执行 CREATE EXTENSION，而二进制层面的安装（make install 或装包）一台机器做一次就够。

三条路线殊途同归，用一张分支图看清走向：

```mermaid
flowchart TD
    ROOT["pgvector 三条安装路线"] --> P["扩展包管理器：pig"]
    ROOT --> S["源码编译"]
    ROOT --> R["RPM/离线包"]
    P --> P0["适用：快速部署、不想折腾依赖"]
    P --> P1["pig repo add pgdg + pig ext install pgvector"]
    P --> P2["依赖自动带上，支持 PG 13~17"]
    P --> P3["实测同一思想的 Debian 路线：apt-get install postgresql-16-pgvector"]
    S --> S0["适用：需要特定版本、环境无审批渠道"]
    S --> S1["git clone --branch v0.8.1 ... && make && make install"]
    S --> S2["最通用最灵活，但要自己处理依赖与 pg_config"]
    R --> R0["适用：企业生产、内网离线环境"]
    R --> R1["需提前把 llvm、git 等依赖备齐"]
    P --> V["殊途同归：最终都收敛到同一组文件落位"]
    S --> V
    R --> V
    V --> V1["数据库层面的交付动作只有一句 CREATE EXTENSION"]
```

## 二、源码编译：两个经典坑与 pg_config 这个「桥梁」

需要特定版本或环境受限时，源码编译是最通用的路线。标准流程只有三步（命令来自课程演示，分支以官方仓库为准）：

```bash
git clone --branch v0.8.1 https://github.com/pgvector/pgvector.git
cd pgvector
make && make install    # may need sudo
```

坑却有两个，都很经典。

**坑一：Permission denied。** 以 postgres 用户执行 `make install` 时，安装目标在 /usr 目录下、属于 root，直接报权限不足。想当然地加上 sudo，立刻撞上：

**坑二：pg_config command not found。** sudo 切换后环境变化，找不到 pg_config 命令。原因说来简单：sudo 出于安全考虑会重置 PATH（sudoers 里的 secure_path），而 pg_config 通常住在版本化的 bin 目录（如 /usr/lib/postgresql/16/bin），并不在重置后的默认路径里。这是初学者最容易卡住的地方，值得把概念讲透：**pg_config 是扩展构建系统与 PostgreSQL 安装之间的桥梁**：它告诉扩展的 Makefile，PG 装在哪里、头文件在哪、动态库目录在哪。没有这份「地址簿」，make 连往哪儿拷文件都不知道。实测它的输出（容器内）：

```text
$ pg_config --version
PostgreSQL 16.16 (Debian 16.16-1.pgdg13+1)
$ pg_config --bindir
/usr/lib/postgresql/16/bin
$ pg_config --includedir-server
/usr/include/postgresql/16/server          ← 编译扩展需要的头文件
$ pg_config --pkglibdir
/usr/lib/postgresql/16/lib                 ← .so 动态库的安装目标
$ pg_config --sharedir
/usr/share/postgresql/16
$ pg_config --pgxs
/usr/lib/postgresql/16/lib/pgxs/src/makefiles/pgxs.mk
```

最后一条 `--pgxs` 是关键：**PGXS 是 PG 的扩展开发框架**，扩展的 Makefile 正是借它才能正确编译安装，没有 pg_config，整条链路无从谈起。而 pg_config 随**开发包**（RPM 世界的 postgresql17-devel / Debian 的 postgresql-server-dev-16）一起安装，只装 server 不装 devel 的环境天然缺它。所以遇到「command not found」的第一反应不是到处找二进制，而是先确认 devel 包装没装：补上开发包，桥梁自然就位。

坑二的处方就是显式指定桥梁位置（课程演示的命令）：

```bash
sudo make PG_CONFIG=/usr/pgsql-17/bin/pg_config install
```

或在环境变量中把 pg_config 所在目录补进 PATH，两种写法等价，选顺手的即可。安装成功的标志是两个文件落位：动态库 `vector.so` 进入 pkglibdir 对应目录，控制文件 `vector.control` 与 SQL 脚本进入 `share/extension/`。之后任何安装方式殊途同归，在数据库里执行 `CREATE EXTENSION vector;` 即可交付 vector 类型。

## 三、怎么选

- **新手与快速验证**：pig / PGDG 包管理器路线，一条命令，依赖无忧；
- **特定版本、定制环境**：源码编译，掌握 pg_config 后其实「编译安装 pgvector 并不难：正确处理好依赖、正确理解 pg_config 的作用即可」；
- **离线生产**：RPM 包，把依赖提前备齐；
- **受限环境**：没有系统权限或用云托管数据库时，前两条路都走不通，只能看平台是否预置了 pgvector，选型前先查扩展清单。

## 小结

- 三条路线：pig 一键（自动依赖，PG 13~17）、源码编译（最灵活，可指定版本）、RPM 离线（企业生产）；
- 实测 PGDG 包管理器路线：postgresql-16-pgvector → CREATE EXTENSION → \dx 确认 0.8.7 → vector(1300) 向量表即建即用；
- pg_config 是扩展构建的桥梁：bindir、includedir-server、pkglibdir、sharedir、pgxs 一应俱全（实测输出）；
- 源码路线两大坑：postgres 用户 make install 遇 Permission denied；加 sudo 后遇 pg_config command not found，处方是 `make PG_CONFIG=... install`，根源是只装了 server 没装 devel 包；
- 装好的标志：pkglibdir 下有 vector.so、share/extension 下有 vector.control。

扩展装好了，向量类型也建了。下一节深入底层：这些向量在 PG 的数据页里到底是怎么存的。

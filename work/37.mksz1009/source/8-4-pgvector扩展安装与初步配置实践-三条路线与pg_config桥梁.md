# pgvector 安装实战：三条路线与 pg_config 这个"桥梁"

PG 生态里上千个扩展，装一个插件曾经意味着处理一堆依赖——直到社区出现了扩展包管理器。本节讲透 pgvector（PG 官方推荐的向量扩展，支持高维向量存储、相似度计算与向量索引）的三条安装路线：包管理器一键安装、源码编译、离线 RPM 包；并正面拆解源码路线最经典的两个坑——权限不足与"pg_config command not found"。文章中的 PGDG 包管理器路线、CREATE EXTENSION 与建表验证均在 PostgreSQL 16 容器中实测，源码路线的关键命令与报错来自课程演示。

## 一、三条安装路线对比

| 路线 | 命令形态 | 适用场景 | 特点 |
|---|---|---|---|
| 扩展包管理器（pig） | `pig repo add pgdg` + `pig ext install pgvector` | 快速部署、不想折腾依赖 | 自动拉取依赖（llvm、python 等），支持 PG 13~17，也可指定版本 |
| 源码编译 | `git clone --branch v0.8.1 ... && make && make install` | 需要特定版本、环境无审批渠道 | 最通用最灵活，但要自己处理依赖与 pg_config |
| RPM/离线包 | 预先下载好依赖包安装 | 企业生产、内网离线环境 | 需提前把 llvm、git 等依赖备齐 |

pig 是面向 PG 扩展的开源包管理器，把"yum 装软件"的体验带到了扩展世界：`pig repo add pgdg` 添加仓库，`pig ext install pgvector` 一条命令完成安装——依赖（ llvm 运行时、python 绑定等）自动带上，这正是传统方式最磨人的部分。

**本文实测走的是同一思想的 Debian 路线（PGDG 软件源）**，在 PostgreSQL 16 容器内：

```bash
apt-get install -y postgresql-16-pgvector
```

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

第一张向量表随之而来——与建普通表毫无区别，只是列类型换成 `vector(维度)`。实测建一张 1300 维的表并插入一条向量（维度用子查询拼接生成）：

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

## 二、源码编译：两个经典坑与 pg_config 这个"桥梁"

需要特定版本或环境受限时，源码编译是最通用的路线。标准流程只有三步（命令来自课程演示，分支以官方仓库为准）：

```bash
git clone --branch v0.8.1 https://github.com/pgvector/pgvector.git
cd pgvector
make && make install    # may need sudo
```

坑却有两个，都很经典。

**坑一：Permission denied。** 以 postgres 用户执行 `make install` 时，安装目标在 /usr 目录下、属于 root——直接报权限不足。想当然地加上 sudo，立刻撞上：

**坑二：pg_config command not found。** sudo 切换后环境变化，找不到 pg_config 命令。这是初学者最容易卡住的地方，值得把概念讲透：**pg_config 是扩展构建系统与 PostgreSQL 安装之间的桥梁**——它告诉扩展的 Makefile，PG 装在哪里、头文件在哪、动态库目录在哪。实测它的输出（容器内）：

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

最后一条 `--pgxs` 是关键：**PGXS 是 PG 的扩展开发框架**，扩展的 Makefile 正是借它才能正确编译安装——没有 pg_config，整条链路无从谈起。而 pg_config 随**开发包**（RPM 世界的 postgresql17-devel / Debian 的 postgresql-server-dev-16）一起安装，只装 server 不装 devel 的环境天然缺它。

坑二的处方就是显式指定桥梁位置（课程演示的命令）：

```bash
sudo make PG_CONFIG=/usr/pgsql-17/bin/pg_config install
```

或在环境变量中把 pg_config 所在目录补进 PATH。安装成功的标志是两个文件落位：动态库 `vector.so` 进入 pkglibdir 对应目录，控制文件 `vector.control` 与 SQL 脚本进入 `share/extension/`——之后任何安装方式殊途同归，在数据库里执行 `CREATE EXTENSION vector;` 即可交付 vector 类型。

## 三、怎么选

- **新手与快速验证**：pig / PGDG 包管理器路线，一条命令，依赖无忧；
- **特定版本、定制环境**：源码编译，掌握 pg_config 后其实"编译安装 pgvector 并不难——正确处理好依赖、正确理解 pg_config 的作用即可"；
- **离线生产**：RPM 包，把依赖提前备齐。

## 小结

- 三条路线：pig 一键（自动依赖，PG 13~17）、源码编译（最灵活，可指定版本）、RPM 离线（企业生产）；
- 本文实测 PGDG 包管理器路线：postgresql-16-pgvector → CREATE EXTENSION → \dx 确认 0.8.7 → vector(1300) 向量表即建即用；
- pg_config 是扩展构建的桥梁：bindir、includedir-server、pkglibdir、sharedir、pgxs 一应俱全（实测输出）；
- 源码路线两大坑：postgres 用户 make install 遇 Permission denied；加 sudo 后遇 pg_config command not found——处方是 `make PG_CONFIG=... install`，根源是只装了 server 没装 devel 包；
- 装好的标志：pkglibdir 下有 vector.so、share/extension 下有 vector.control。

扩展装好了，向量类型也建了。下一节深入底层：这些向量在 PG 的数据页里到底是怎么存的。

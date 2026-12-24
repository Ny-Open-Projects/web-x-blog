---
disableNunjucks: true
title: "pgAdmin 与 DBeaver：选对你的 PostgreSQL 图形化工具"
date: 2026-11-25 09:18:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# pgAdmin 与 DBeaver：选对你的 PostgreSQL 图形化工具

psql 很强大，但图形化界面（GUI）在学习曲线和可视化上不可替代。PostgreSQL 生态里最常用的两款是：官方出品的 pgAdmin 4 和跨库通用的 DBeaver。这一节讲清它们的定位、核心功能与适用场景，再特别点出 DBeaver 的 Max Rows 这个容易误导性能判断的坑，最后给出基于 Awesome PostgreSQL 仓库的完整选型地图。

## 一、pgAdmin 4：官方出品的贴身管家

pgAdmin 是 PostgreSQL 官方提供的图形化管理工具，定位是数据库管理、配置查看、基本查询，对新手格外友好。使用从 Register Server 开始：起个名字（如 My Server）、填 IP（本地就填 localhost）、端口和密码即可连上；左侧对象树按「数据库 → schema → 表、视图、索引」层层展开，全库对象一目了然。

```mermaid
mindmap
  root((pgAdmin 4))
    对象浏览器
      库与Schema
      表索引约束
    Query Tool
      SQL 执行
      图形化执行计划
    Dashboard
      会话与TPS
      锁与配置与日志
      system_stats 系统监控
    其他工具
      Schema Diff
      ER 图
      内置 psql Tool
```

这张图是 pgAdmin 的能力全景，几个亮点值得单独说：

- **Query Tool**：Tools 菜单打开，写 SQL 点 Execute 即得结果，课程里演示的 `SELECT count(*) FROM pg_class;` 就是统计库里有多少个对象；
- **图形化执行计划**：执行计划可视化生态里有四款 PEV（Postgres Explain Visualizer）类工具，而 pgAdmin 自带的能力同样出色：点 Explain/Analyze 后，计划以算子树呈现，可以缩放查看每个节点的实际耗时、Actual Rows、过滤掉多少行，比文本 EXPLAIN 直观得多；
- **Dashboard 仪表盘**：实时显示会话数、TPS、每秒行插入/更新，还有 Activity、锁等待、服务器配置、最新日志（text/CSV 可切换）多个页签。其中 System 页签展示 CPU 使用率（idle/kernel/user）、Load Average（最近 1/5/10/15 分钟）、内存、存储空间与每秒 I/O，前提是先装上 **system_stats 扩展**（EDB 实现，通过操作系统接口采集状态）；
- **Schema Diff 与 ER 图**：比较两个 schema 的差异并生成变更脚本，迁移维护利器；
- **内置 psql Tool**：新版本支持在 GUI 里直接打开 psql 终端，DBA 和运维喜欢的 `\d`、`\di` 元命令照用不误。

其他工作台（Query Tool Workspace、PostgreSQL Workspace、Schema Diff Workspace 等）可参照官网文档深入。结论：专门使用 PostgreSQL，学习期快速熟悉对象结构、查表结构索引约束、看参数，pgAdmin 是最贴切、最全面的首推工具。

## 二、DBeaver：通用数据库的瑞士军刀

DBeaver 的定位完全不同：它是一款通用数据库管理工具，不只支持 PostgreSQL，MySQL、Oracle、SQL Server、ClickHouse 等都通吃，SQL、NoSQL 乃至文件类数据源都能纳管。新建连接选 PostgreSQL，填 Host、端口、密码，首次使用会自动下载 JDBC 驱动，之后同样能浏览对象、开 SQL Editor 执行查询。

很多开发者和 DBA 更倾向 DBeaver，原因有三：一套工具管理多个数据库系统（企业里 PG、MySQL、SQL Server、Oracle 混布时尤其省心）；SQL 编辑器功能强大，补全、格式化都很好用；它适合数据分析与查询，而不只是管理。还有一个很受欢迎的点是一键获取 DDL：PostgreSQL 没有内置「直接吐出建表语句」的函数，手工拼很痛苦，DBeaver 里右键一下就能导出整张表的 DDL（背后等价于 pg_dump 的能力，下一节实测）。Export Data 功能则把查询结果导出成多种格式。

## 三、Max Rows 的坑：GUI 看到的可能不是全部

DBeaver 有个必须知道的默认行为：**Max Rows 限制单批返回的行数**（默认 200 行，可调到 500、1000 等）。它的本意是防护，查询千万行的大表时，一次性把结果全部拉回客户端会撑爆内存。但副作用是：你在 GUI 里看到的永远只是前 N 行。

这带来两个容易踩的坑。其一，验证查询结果完整性时，GUI 显示的行数可能只是被截断的部分；其二，性能测试时容易产生误解：同样的 SQL，服务器上 psql 跑得很快，DBeaver 里却很慢，原因可能是多方面的，比如 PG 9.6 引入的并行查询在部分场景本就不生效（FULL JOIN、FDW 外表、CTE 等），而 GUI 工具受 Max Rows 与驱动行为影响，执行路径可能和服务器端不一致。DataGrip 这类工具同样默认限制返回行数。结论：**做性能测试、验证结果，务必回到服务器端用 psql**，GUI 适合浏览和开发。

## 四、GUI 背后的 SQL：容器实测

GUI 工具本身无法在容器里复现，但它们演示的功能背后都是标准的 SQL 与命令。下面把课程里出现的关键操作在 PostgreSQL 16 容器里实测一遍，覆盖 pgAdmin 的 Query Tool 演示查询、Dashboard 的会话统计，以及 DBeaver 一键 DDL 的等价命令 pg_dump：

```sql
SELECT version();

SELECT count(*) AS objects FROM pg_class;

CREATE TABLE demo (id int PRIMARY KEY, note text);
INSERT INTO demo SELECT g, 'note ' || g FROM generate_series(1, 1000) AS g;

-- pgAdmin Dashboard 上看到的「会话数」
SELECT count(*) AS sessions FROM pg_stat_activity;

SELECT count(*) AS my_rows FROM demo;
```

真实运行结果：

```text
 objects
---------
     413
(1 row)

 sessions
----------
        6
(1 row)

 my_rows
---------
    1000
(1 row)
```

pg_class 统计出全库 413 个对象（系统表占大头），pg_stat_activity 显示当前 6 个会话，这两条正是 Dashboard 数据页签背后的数据源。再用 pg_dump 提取 demo 表的 DDL，等价于 DBeaver 的「Generate DDL」：

```bash
docker exec pg_blogtest pg_dump -U postgres --schema-only -t demo
```

真实输出（节选核心部分，省去会话参数设置等样板行）：

```sql
CREATE TABLE public.demo (
    id integer NOT NULL,
    note text
);

ALTER TABLE public.demo OWNER TO postgres;

ALTER TABLE ONLY public.demo
    ADD CONSTRAINT demo_pkey PRIMARY KEY (id);
```

建表语句、属主、主键约束一次拿全，GUI 的「一键 DDL」不过是把这条命令包了个按钮。

## 五、工具选型地图：Awesome PostgreSQL

想看更全的生态，逛 Awesome PostgreSQL 这个仓库就够了，它按类别整理了 PG 的成熟工具与上下游生态。GUI 分区里：Adminer 偏 Web 管理，DataGrip 是专业 SQL IDE（商业），Metabase 偏 BI 与分析，此外还有 TablePlus、Mathesar、pgModeler、pgweb、JackDB 等；CLI 分区里，内置 psql 之外还有 pgcli 这类带自动补全的衍生命令行工具。

```mermaid
flowchart TD
    A["需要一个 PostgreSQL 客户端"] --> B{"主要使用场景"}
    B -->|"只用 PG 管理与学习"| C["pgAdmin 4 官方工具"]
    B -->|"多库混用 开发分析"| D["DBeaver 通用客户端"]
    B -->|"商业 IDE 深度 SQL"| E["DataGrip 与 Navicat"]
    B -->|"命令行键盘流"| F["psql 与 pgcli"]
```

上图把选型逻辑收敛成一句话：专用 PG 选 pgAdmin，通用开源选 DBeaver，商业需求看 DataGrip、Navicat，键盘流留在 psql。工具只是辅助，真正重要的是你对 PostgreSQL 本身的理解——工具选对了，效率加倍；内功练扎实了，换什么工具都顺手。

## 小结

- pgAdmin 4 是官方 GUI：对象树、Query Tool、图形化执行计划、Dashboard（装 system_stats 可看 CPU/内存/存储/负载）、Schema Diff、ER 图、内置 psql Tool，管理学习首选。
- DBeaver 是通用客户端：多数据库一套纳管、SQL 编辑器补全格式化强、偏开发与分析，还能一键导出 DDL（等价 pg_dump --schema-only，已实测）。
- DBeaver 默认 Max Rows 200：GUI 结果可能被截断，性能与正确性验证必须回服务器端 psql；FULL JOIN、FDW、CTE 等场景并行本就不生效，别把 GUI 的慢误判成数据库慢。
- GUI 功能背后都是标准 SQL：pg_class 统计对象数、pg_stat_activity 统计会话，实测值分别为 413 与 6。
- 选型一句话：专用 PG 用 pgAdmin，跨库开发用 DBeaver，商业深度用 DataGrip，命令行留在 psql 与 pgcli。

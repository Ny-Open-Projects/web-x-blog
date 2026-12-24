---
disableNunjucks: true
title: "为什么 AI 时代的首选数据库是 PostgreSQL"
date: 2026-11-25 09:00:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# 为什么 AI 时代的首选数据库是 PostgreSQL

如果要回答「AI 时代值得深学的数据库是哪一个」，PostgreSQL 是目前证据最充分的答案：权威排名重回全球第一梯队，开发者使用率登顶第一，并且正在成为大量 AI 应用的默认数据底座。下面回答三个问题：为什么此刻值得深学 PostgreSQL，它凭什么承接 AI 应用，这门课程会带你走一条怎样的路线。读完你手里会有一张清晰的地图：要补哪些能力、按什么顺序补。

## 一、数据说话：PostgreSQL 已回到第一梯队

判断一项技术值不值得投入，最直接的依据是趋势。数据库领域最常引用的榜单是 DB-Engines，它按搜索热度、技术趋势、问答社区、招聘岗位、社交讨论等多个信号综合计算，每月更新。在 2026 年 7 月的榜单上，PostgreSQL 位列全球数据库总榜第 4 名，站稳第一梯队；把时间轴拉长到 2014 年至今的趋势图，它的热度曲线自 2020 年起明显上扬，与第 3 名 Redis 的差距不断缩小，生态势能、扩展能力与开发者心智都在同步变强。

另一个更有说服力的信号来自一线开发者。Stack Overflow 2025 年开发者调查显示，PostgreSQL 的使用率达到 55.6%，在所有数据库中排名第一；而在正在使用 AI 的专业开发者群体中，这个比例达到 59.5%。两组数字合起来说明一件事：PostgreSQL 已经不是小众的学院派选择，也不是短期风口，而是越来越多开发者和企业正在选择的核心数据底座。过去「Oracle、MySQL、SQL Server 三足鼎立」的叙事，正在被改写。

## 二、角色之变：从「存取数据」到「AI 数据底座」

趋势背后有一个更本质的原因：数据库这个角色本身在变化。

过去谈数据库，关心的就是三件事：数据能正确存进去、需要时能正确查出来、并发之下保证一致性。一个应用处理的基本是「业务表」，关系模型几乎覆盖全部需求。

AI 时代不一样。一个 AI 应用要处理的不只是业务表：文档要解析入库，文本和图片要变成向量（embedding，把非结构化内容编码成一串数字，用数字之间的距离表达语义相似度），搜索要支持全文检索，位置类业务涉及空间数据，同时还要权限治理与安全审计。AI 需要的并不是「又一个数据库」，而是一套能支撑多种数据形态、多种查询方式、多种业务场景的一体化数据底座。

很多 AI 项目真正落地时，难点往往不在模型，而在数据侧：数据怎么进入系统、进去之后怎么检索、如何多维度关联、如何治理、如何稳定运行。这些环节恰好是 PostgreSQL 最擅长的地方。

## 三、六边形战士：一套引擎，多种数据形态

把 PostgreSQL 的能力摊开看，它像一个 AI 时代的六边形战士——每一面都能打：

```mermaid
mindmap
  root((PostgreSQL))
    关系内核
      SQL 与事务
      索引与约束
      MVCC 并发控制
      WAL 与高可用复制
    扩展生态
      PostGIS 空间数据
      pgvector 向量检索
      内置全文检索
      AGE 图扩展
    安全治理
      权限与角色
      行级安全策略
      安全审计
```

这张图是 PostgreSQL 的能力全景：中间是几十年历史沉淀出的关系内核，外圈是可以按需插拔的扩展生态。

- **关系内核**：成熟稳定的关系型数据库，具备 SQL、事务、索引、约束等基本功，以及 MVCC（多版本并发控制，让读写互不阻塞）、WAL（预写日志，保证崩溃后数据不丢）和高可用复制这些核心机制。
- **扩展生态**：空间数据有 PostGIS，不少人是先用 PostGIS 才反过来认识 PostgreSQL 的；全文检索是内置能力（tsvector 文本向量），还有 pg_search 这类把 BM25 相关性排序带进 PG 的扩展；向量检索有目前最流行的 pgvector，社区里还有 DiskANN、pgvecto.rs 等方案；图检索有 AGE 扩展，PostgreSQL 19 更是引入了原生 Property Graph 能力。
- **安全治理**：权限、审计、行级安全策略（Row Level Security，精确控制「谁可以看到哪一行」）等企业级机制齐全。

它的核心价值不在于「恰好是一个数据库」，而在于能把结构化数据、全文检索、向量搜索、空间数据、安全治理与高可用组合在同一个引擎里。空口无凭，下面用一个可以直接跑的例子感受一下，一张 notes 表同时承载关系查询、数组、JSON 文档和全文检索四种形态（PostgreSQL 16，Docker 官方镜像 postgres:16 实测）：

```sql
CREATE TABLE notes (
    id         serial PRIMARY KEY,
    title      text NOT NULL,
    tags       text[] NOT NULL DEFAULT '{}',
    meta       jsonb NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO notes (title, tags, meta) VALUES
    ('Getting started with PostgreSQL', '{db,sql}', '{"author": "xiongcc", "pages": 320}'),
    ('Vector search with pgvector',     '{db,ai}',  '{"author": "xiongcc", "pages": 45}'),
    ('Backup and recovery basics',      '{ops}',    '{"author": "dba", "pages": 88}');
```

表里除了常规列，tags 是数组类型，meta 是 jsonb 类型。下面四条查询分别代表四种数据形态的访问方式：

```sql
-- 1) 纯关系查询：按主键顺序取标题和页数
SELECT id, title, meta->>'pages' AS pages FROM notes ORDER BY id;

-- 2) 数组查询：找出打了 ai 标签的笔记
SELECT title FROM notes WHERE 'ai' = ANY (tags);

-- 3) JSON 查询：页数超过 50 的笔记及其作者
SELECT title, meta->>'author' AS author FROM notes WHERE (meta->>'pages')::int > 50;

-- 4) 全文检索：标题命中 vector search 的笔记
SELECT title FROM notes
WHERE to_tsvector('english', title) @@ plainto_tsquery('english', 'vector search');
```

真实运行结果：

```text
 id |              title              | pages
----+---------------------------------+-------
  1 | Getting started with PostgreSQL | 320
  2 | Vector search with pgvector     | 45
  3 | Backup and recovery basics      | 88
(3 rows)

            title
-----------------------------
 Vector search with pgvector
(1 row)

              title              | author
---------------------------------+---------
 Getting started with PostgreSQL | xiongcc
 Backup and recovery basics      | dba
(2 rows)

            title
-----------------------------
 Vector search with pgvector
(1 row)
```

同一次建表、同一份数据，`ANY` 处理数组、`->>` 处理 JSON、`to_tsvector @@ plainto_tsquery` 做全文匹配，这些能力不需要任何额外中间件，全部出自同一个引擎。等学到向量章节，再装上 pgvector 扩展，第五种形态（向量相似度检索）也仍然在这一个库里完成。

## 四、学习路线：三步从入门到落地

这门课程的设计对应三个阶段：

```mermaid
flowchart LR
    A["第一阶段 基础起步"] --> B["第二阶段 原理进阶"]
    B --> C["第三阶段 实战与 AI"]
    A1["安装部署与工具链"] --> A
    A2["SQL 基础语法"] --> A
    B1["进程内存与存储架构"] --> B
    B2["事务 索引 执行计划"] --> B
    C1["备份 安全 高可用"] --> C
    C2["pgvector 与智能问答"] --> C
```

第一阶段解决「跑起来」。很多人学数据库第一关就卡在环境搭不起来、工具不会用、参数看不懂，所以课程先从安装部署、psql 客户端、常见参数与数据目录结构讲起，先具备动手能力。

第二阶段解决「懂原理」。进入 WAL、事务机制、MVCC、索引原理与执行计划分析这些核心机制，知道每条 SQL 在数据库内部经历了什么，而不是只会背语法。

第三阶段解决「用得好」。覆盖索引优化、慢查询诊断、备份恢复、安全权限、高可用，再把向量检索和智能问答项目纳入主线，不仅掌握传统 PostgreSQL，也理解它如何真正承接 AI 应用。

三点设计思路贯穿全程：体系完整（基础、原理、优化、运维、高可用、AI 实战全覆盖）、实践驱动（关键能力都配真实命令、案例与操作演示）、面向趋势（向量、图、智能问答进入主线）。适合的读者也很明确：想在 AI 时代补齐数据库能力的学习者、日常做数据库开发与运维调优的技术人员，以及需要理解向量数据库与智能问答背后数据能力的 AI 应用开发者。

## 小结

- PostgreSQL 目前位列 DB-Engines 全球总榜第 4 名；Stack Overflow 2025 调查中使用率 55.6% 排名第一，AI 开发者群体中达 59.5%。
- AI 时代数据库的角色从「存取数据」升级为「一体化数据底座」，这是 PostgreSQL 崛起的根本原因。
- 它的核心竞争力是「一库多能」：关系内核 + 扩展生态（PostGIS、pgvector、内置全文检索、AGE）+ 安全治理，全部组合在同一引擎内。
- 课程路线三步走：基础起步 → 原理进阶 → 实战与 AI，目标是让你从「会用数据库」走到「懂用数据库」。
- 学 PostgreSQL 不是追短期风口，而是补齐长期迁移方向上的两项能力：数据库功底，和 AI 数据底座能力。

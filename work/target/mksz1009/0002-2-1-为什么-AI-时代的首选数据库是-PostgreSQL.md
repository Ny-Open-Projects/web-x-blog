---
disableNunjucks: true
title: "为什么 AI 时代的首选数据库是 PostgreSQL"
date: 2026-11-25 09:02:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# 为什么 AI 时代的首选数据库是 PostgreSQL

上一节导学给了一张全景地图，这一节回答那个更根本的问题：凭什么说 AI 时代的首选数据库是 PostgreSQL？答案不靠情怀，而是四条相互印证的证据链：技术能力的六个维度、AI 场景的天然适配、巨头们真金白银的收购动作，以及国内信创名录里的密集身影。读完之后，你可以把「为什么选 PostgreSQL」这个论证完整地复述给任何人。

## 一、六边形战士：六个维度都没有短板

把 PostgreSQL 的技术能力放进六个维度里看，它几乎没有短板：

```mermaid
flowchart TB
    PG(("PostgreSQL"))
    TX["事务处理"] --- PG
    AN["分析处理"] --- PG
    GIS["地理信息"] --- PG
    TS["时序数据"] --- PG
    VEC["向量检索"] --- PG
    CLD["云原生"] --- PG
```

这张图以 PostgreSQL 为中心，六个分支就是它的六个能力面。逐一来看：

- **事务处理**：PostgreSQL 从诞生之初就是标准的关系型数据库，支持强一致性和复杂事务，扛得住企业核心业务「数据不丢、不重」的硬要求。
- **分析处理**：有强大的优化器和丰富的索引类型；想要列存加速，有 pg_mooncake、pg_analytics、Hydra 等列存插件；更大规模的分析场景还有 Greenplum、Postgres-XC 这类 PG 系衍生的分布式数据库。
- **地理信息**：PostGIS 是 GIS 领域事实上的标准方案，也是 PostgreSQL 最著名的杀手锏之一。
- **时序数据**：TimescaleDB 让 PostgreSQL 直接承接 IoT 与监控这类时序场景。
- **向量检索**：pgvector 与 pgvectorscale 等衍生插件，让 PostgreSQL 在 AI 浪潮中站稳脚跟。
- **云原生**：主流云厂商几乎都有 PostgreSQL 托管版本；阿里 PolarDB、腾讯 TDSQL-PG、Google AlloyDB 等 PG 系云原生数据库进一步支持分布式与弹性扩展。

支撑这六个面的，是 PostgreSQL 的独门武器：**扩展机制**。数据类型、索引方法甚至存储方式，都可以通过扩展插入数据库内核，这正是它一个引擎覆盖多种场景的根本原因。六边都强意味着什么？意味着你的技术栈里有一个 PostgreSQL，就可以满足非常复杂的多样化企业需求，不必为每个场景各引一个组件。

## 二、AI 场景的独到优势：不只是存和查

大模型火热之后，数据的角色变了：不再局限于「存进去、查出来」，而是要参与实时计算、向量检索、模型推理、AIGC 交互。PostgreSQL 在这些环节恰好都有现成的答案。

最直观的一条：装上 pgvector 扩展，PostgreSQL 就能直接存储向量并做相似度检索。而传统做法是把业务数据放在关系数据库、把向量数据放进 Milvus、Pinecone 这类专用向量数据库，再用 API 把两套系统对接起来，架构复杂、成本翻倍。两种方案的差异一看便知：

```mermaid
flowchart TB
    subgraph OLD["传统做法 两套系统"]
        direction LR
        A["业务数据"] --> B[("关系数据库")]
        C["向量数据"] --> D[("专用向量库")]
        B -. "API 同步" .-> D
    end
    subgraph NEW["PostgreSQL 一体化方案"]
        direction LR
        E["业务数据 + 向量数据"] --> F[("PostgreSQL + pgvector")]
    end
    OLD --> NEW
```

上图上半部分是两套系统：两个库之间的虚线代表用 API 做数据同步，这正是架构复杂度和故障点的来源；下半部分是一体化方案：两类数据落进同一个库，统一管理。此外，PostgreSQL 数十年积累的企业级底座（事务、备份、权限、安全）对 AI 应用落地而言是「白送」的能力，而这恰恰是很多新兴数据库最薄弱的地方。

在装 pgvector 之前，其实纯 SQL 就能体会向量检索的本质：余弦相似度。下面这个例子在 PostgreSQL 16（Docker 官方镜像）实测通过：三篇文档各用一个三维向量表示，查询向量代表「数据库」语义，看哪篇文档离它最近。

```sql
CREATE TABLE docs (
    id    serial PRIMARY KEY,
    title text NOT NULL,
    vec   float8[] NOT NULL
);

INSERT INTO docs (title, vec) VALUES
    ('PostgreSQL tutorial',      ARRAY[0.2, 0.8, 0.6]::float8[]),
    ('Vector similarity search', ARRAY[0.1, 0.9, 0.5]::float8[]),
    ('Weekend hiking route',     ARRAY[0.9, 0.1, 0.2]::float8[]);

-- 查询向量：语义上与「数据库」相关
WITH target(vec) AS (
    VALUES (ARRAY[0.0, 1.0, 0.3]::float8[])
)
SELECT d.title,
       round(
         ( (SELECT sum(u.a * u.b) FROM unnest(d.vec, t.vec) AS u(a, b))
           / (SELECT sqrt(sum(x * x)) FROM unnest(d.vec) AS x)
           / (SELECT sqrt(sum(y * y)) FROM unnest(t.vec) AS y)
         )::numeric
       , 4) AS cosine_similarity
FROM docs d CROSS JOIN target t
ORDER BY cosine_similarity DESC;
```

真实运行结果：

```text
          title           | cosine_similarity
--------------------------+-------------------
 Vector similarity search |            0.9723
 PostgreSQL tutorial      |            0.9204
 Weekend hiking route     |            0.1653
```

每行结果都是「点积除以两个向量模长的乘积」：两篇数据库相关文档的相似度高达 0.97 和 0.92，而爬山路线只有 0.17，排序完全符合语义直觉。这个例子说明向量检索的原理本身并不神秘；等数据量和维度上来之后，才需要 pgvector 的专用向量类型和索引来加速，届时一条 `embedding <=> 查询向量` 再 `ORDER BY ... LIMIT` 就能搞定，本书后面的向量章节会专门展开。

## 三、巨头用真金白银投票：2025 年的收购潮

产业界的动向是最诚实的投票。2025 年围绕 PostgreSQL 发生了三笔标志性收购：

```mermaid
flowchart TD
    ROOT["2025 年 PostgreSQL 生态收购潮"] --> N1["5 月 Databricks 收购 Neon"]
    ROOT --> N2["6 月 Snowflake 收购 Crunchy Data"]
    ROOT --> N3["10 月 Databricks 收购 Mooncake Labs"]
```

- **Neon**：基于 PostgreSQL 的 Serverless 数据库（按用量自动伸缩的云数据库），实现了存储计算分离、秒级弹性伸缩，还提供了类似 Git 的数据库分支能力：像代码 branch、merge、switch 一样，数据也能分支、回滚。这与 Databricks「助力企业构建自主智能体」的战略直接契合。
- **Mooncake Labs**：它的 pg_mooncake 插件把 DuckDB（列存 + 向量化执行的分析引擎，常被称作分析界的 SQLite）整合进 PostgreSQL，配套的 moonlink 则实现数据实时入湖、免 ETL，官方口径下分析性能提升 10 到 100 倍。Databricks 前脚收购 Neon，国庆前后又把 Mooncake Labs 揽入怀中。
- **Crunchy Data**：Snowflake 看到 Databricks 的大动作后随即跟进，收购了这家以企业级安全合规见长的 PostgreSQL 服务商。

两家做云数仓的事实标准厂商，抢的都是 PostgreSQL 这块阵地。原因很清楚：PostgreSQL 已经是开源数据库的事实标准：扩展丰富、运维工具成熟、可扩展性无与伦比；云厂商只要让用户在自己的平台上继续用熟悉的 PG，就能在最短时间内承接住有 AI 需求的存量用户。这也呼应了「融合」这个大趋势：就像打电话、听歌、拍照曾经各自一个设备，如今一部手机全包；业务事务、分析、AI 检索原本分散在不同系统里，数据孤岛之间来回搬运徒增复杂度，而 PostgreSQL 一套引擎就能把技术栈大幅简化。

## 四、信创国产化：名录里全是 PG 的影子

在国内还有一条独特的证据链：信创国产化。关键行业要面对国产化改造替代：原来用 Oracle、SQL Server 的系统，要替换成国产数据库。安全可靠测评目录（也就是选型时用来指导「可以选哪些国产库」的名录）里，PG 的身影非常密集：瀚高安全数据库、电科金仓 KingbaseES、海量 Vastbase、优炫数据库、神通数据库，还有 GaussDB/openGauss 系的产品，它们要么直接基于 PostgreSQL 二次开发，要么是 PG 系衍生的发行版。

这意味着学好 PostgreSQL 在国内多了一层现实价值：掌握了 PG，再去上手这些国产数据库几乎是零成本切换，可谓「神功护体」、一通百通。这也是 PG 在国内的核心竞争力之一。

## 五、十年趋势：稳步上升

把时间轴拉长，PostgreSQL 的态势可以用「稳步上升」概括。DB-Engines 趋势图里，它的热度从 2014 年起持续上涨，多年来一直是增速最快的主流数据库，国内外的技术生态都在不断扩大；它还四次摘得 DB-Engines「年度数据库」（DBMS of the Year）：2017、2018、2020、2023。当下的热门，叠加未来的趋势，结论自然水到渠成：无论从技术能力、AI 适配度、产业动向还是国产化替代来看，PostgreSQL 都是 AI 时代的首选数据库，也是一条必修课。带着这张技术地图去学后面的 SQL 语法、安装配置和向量检索，每一步都会有清晰的目标感。

## 小结

- 六边形战士：事务、分析、地理、时序、向量、云原生六个维度没有短板，背后是扩展机制这把独门武器。
- AI 场景三重优势：pgvector 直接存向量做相似度检索；一体化方案替代「业务库 + 专用向量库」双系统架构；成熟的企业级底座（事务、备份、权限、安全）直接复用。
- 产业证据：2025 年 Databricks 连收 Neon 与 Mooncake Labs，Snowflake 收购 Crunchy Data，PostgreSQL 已是开源数据库的事实标准。
- 信创名录中大量国产数据库基于 PostgreSQL，学好 PG 一通百通。
- 十年来增速最快的主流数据库，四度「年度数据库」，热度与趋势双确认。

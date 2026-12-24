---
disableNunjucks: true
title: "PostgreSQL 生态的 AI 扩展全景：从 pgvector 到库内机器学习"
date: 2026-11-25 10:22:00
categories: [PostgreSQL]
tags: [PostgreSQL]
---

# PostgreSQL 生态的 AI 扩展全景：从 pgvector 到库内机器学习

PG 能摇身一变成为向量数据库，靠的是它独一无二的扩展机制，扩展生态的繁荣程度决定了这条路能走多远。这里盘点 PG 生态里面向 AI 的扩展族谱：负责向量存储与检索的 pgvector 及其两大增强（VectorChord、pgvectorscale）、负责文本与集合相似性的 pg_similarity/smlar、面向应用层的 pgai/pg_summarize/pg_tokenizer，以及把机器学习搬进数据库的 pg4ml 与 PostgresML。pgvector 部分用 PG 16 + PGDG 软件源实测：三种距离算子、精确扫描与两类向量索引的计划对比、2000 维上限报错、以及索引构建进度视图的实时读数。

## 一、pgvector：向量能力的基石

pgvector 的做法优雅至极：给 PG 引入一个新数据类型 `vector`，建表时像指定 `numeric` 精度一样指定维度：

```sql
CREATE TABLE docs (id serial, title text, embedding vector(3));
```

向量从此与普通列无异，可以直接存储、更新、过滤。检索靠三个距离操作符（实测三行小数据）：

```text
 id | l2_distance | neg_inner_product | cosine_distance
  1 |       1.000 |            -1.000 |           0.293
  2 |       1.000 |            -1.000 |           0.293
  3 |       0.000 |            -2.000 |           0.000
```

`<->` 欧氏距离、`<#>` 负内积、`<=>` 余弦距离，分别对应不同的嵌入模型与业务语义，下一节会展开概念。没有索引时是精确检索（逐行算距离），数据量大就必须靠索引。pgvector 支持精确的 flat 扫描与两类近似索引 **IVFFlat 和 HNSW**，实测 10 万条三维向量的 top-5 查询：

```text
-- 无索引：精确扫描全表排序
Seq Scan on vk (actual rows=100000)          Execution Time: 23.391 ms
-- IVFFlat 索引后
Index Scan using vk_ivf on vk                Execution Time: 0.170 ms
-- HNSW 索引后
Index Scan using vk_hnsw on vk               Execution Time: 0.121 ms
```

两个数量级的差距，与关系库「索引 vs 全表扫」的差距如出一辙。它也有一条硬边界：**索引最多支持 2000 维**：实测对 2001 维的列建 HNSW 索引直接报错：

```text
WARNING:  caught: column cannot have more than 2000 dimensions for hnsw index
```

根源就是 PG 默认 8KB 页大小（超长向量条目放不进一个索引页）。这个限制正是催生增强插件的原因之一。另外 HNSW 建索引吃内存，实测 50 万条 64 维向量构建时 PG 主动警告：`hnsw graph no longer fits into maintenance_work_mem after 67070 tuples`，调大 maintenance_work_mem 可显著提速。

## 二、两大索引增强：VectorChord 与 pgvectorscale

**VectorChord**（国内 TensorChord 团队出品，Rust 编写）主打规模与成本：宣称可支撑 100 亿级 768 维向量；**长向量支持最高 6 万维**（绕开 pgvector 的 2000 维索引限制）；官方性能数据称较 pgvector 的 HNSW 实现查询快 5 倍、写入快 16 倍、索引构建快 16 倍；公开基准（LAION-5M，97% 召回率下）给出 VectorChord 400 QPS 对 pgvector 100 QPS、月度成本只有后者的 4%；完全兼容 pgvector 的数据类型，迁移无感，并支持水平扩展与生产级高可用部署。

**pgvectorscale**（Timescale 团队出品）走的是另一条技术路线，在 pgvector 之上提供高级向量索引，三个关键词：**StreamingDiskANN**：一种基于磁盘的 ANN 索引，索引不必全部驻留内存；**统计二进制量化（SBQ）**：压缩向量表示以加速距离计算；**基于标签的过滤向量搜索**：让「先过滤后检索」在向量索引层面高效完成。定位同样是企业级大规模向量检索的增强插件。

一句话分野：两者都是「pgvector 的索引增强包」，VectorChord 强在超大规模与成本，pgvectorscale 强在磁盘友好与量化技术。

## 三、相似性家族：pg_similarity 与 smlar

向量相似之外还有「文本相似」这个平行需求，比如判断「今晚吃了一碗面」与「中午吃了牛肉面」这两句话的相似度，并不需要嵌入模型。**pg_similarity** 内置编辑距离、Jaccard、余弦、TF-IDF 等多种字符串相似度算法，服务模糊搜索、去重检测、数据清洗；**smlar** 则专攻集合：对数组类型按集合相似度（如重叠比例）比对，适合标签集合、购物篮这类「多值属性」的相似计算。

## 四、应用层三件套：pgai、pg_summarize、pg_tokenizer

- **pgai**（Timescale 出品）：把「文本 → embedding」的自动化流水线搬进数据库，直接在 SQL 里调用 OpenAI 等模型的 API 生成向量嵌入，省去应用侧的搬运脚本，定位是快速构建小型语义搜索与 RAG 系统；
- **pg_summarize**：基于 LLM 的文本摘要扩展，在 SQL 内对文本列直接生成摘要，属于「大模型 + SQL」的应用层能力；
- **pg_tokenizer**：SQL 内直接做 token 计数与分词，RAG 系统做上下文分片、控制送入模型的 token 长度时非常顺手。

## 五、库内机器学习：pg4ml 与 PostgresML

更进一步，有人把机器学习整个搬进了数据库。**pg4ml**（SplendidData 出品）是一个 Postgres 内建的机器学习框架：训练与推理都在数据库内完成，数据不动、预测贴身（欺诈检测、推荐这类需要紧贴数据的场景天然契合）；**PostgresML** 则定位为完整的 AI/ML 工作负载管理平台，支持在 SQL 中调用与运行 ML/深度学习模型，甚至在 Postgres 里直接运行 LLM。「SQL 驱动 AI」这条线，把数据库从存储层推到了智能层。

## 六、按需选型：一张决策地图

```mermaid
flowchart TB
    Q[AI 需求在 PG 里怎么落地] --> A[向量存储与检索]
    Q --> B[文本与集合相似性]
    Q --> C[应用层 AI 能力]
    Q --> D[库内机器学习]
    A --> A1[pgvector 基石 2000 维内首选]
    A --> A2[VectorChord 超大规模与成本]
    A --> A3[pgvectorscale 磁盘 ANN 与量化]
    B --> B1[pg_similarity 文本相似]
    B --> B2[smlar 集合与数组相似]
    C --> C1[pgai 文本自动向量化]
    C --> C2[pg_summarize 摘要]
    C --> C3[pg_tokenizer 分词计数]
    D --> D1[pg4ml 库内训练推理]
    D --> D2[PostgresML SQL 调用模型]
```

顺带一个工程小工具：向量索引的构建往往以分钟计，用 `pg_stat_progress_create_index` 视图可以实时读进度。实测 50 万条 64 维向量构建 HNSW 索引期间轮询：

```text
             phase              | blocks_done | blocks_total | tuples_done | tuples_total
 building index: loading tuples |        6346 |        18519 |      171549 |            0
 building index: loading tuples |        8892 |        18519 |      240475 |            0
```

阶段、已完成块数、已处理元组数实时可查，大表建向量索引时用它盯进度，比干等靠谱得多。

## 小结

- pgvector 是基石：vector 类型 + 三种距离算子（`<->`/`<#>`/`<=>`）+ flat/IVFFlat/HNSW 索引，实测 top-5 查询从精确扫描 23.4ms 降到索引后 0.12ms；索引上限 2000 维（实测报错），HNSW 构建受 maintenance_work_mem 制约（实测警告）；
- VectorChord 与 pgvectorscale 是索引增强双雄：前者（Rust）主打 6 万维长向量、百亿规模与成本优势，后者主打 StreamingDiskANN、统计二进制量化与标签过滤；
- 相似性家族：pg_similarity 管文本（编辑距离/Jaccard/余弦/TF-IDF），smlar 管数组集合；
- 应用层 pgai/pg_summarize/pg_tokenizer 把 embedding 生成、摘要、分词搬进 SQL；
- pg4ml 与 PostgresML 让训练与推理发生在库内，「SQL 驱动 AI」；
- 一切的根源仍是 PG 的扩展机制：已有 PG 的企业装上扩展即可变身为向量数据库，无需额外组件、没有数据孤岛。

基石已铺好。下一节正式进入向量世界的基本功：什么是向量数据与向量化表示。

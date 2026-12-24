---
title: "AI Agent全面进阶: ReRank重排序提升RAG系统效果"
date: 2026-11-15 22:48:00
categories: [AI Agent全栈开发, 数据集模块开发]
tags: [RAG, ReRank, 重排序, ContextualCompressionRetriever, CohereRerank, MMR, 交叉编码器, top_n]
---

# AI Agent全面进阶: ReRank重排序提升RAG系统效果

索引阶段做完了，从这一节进入筛选阶段。这里有一个很朴素的判断：向量召回是个粗活，它只保证「大概相关」，不保证「最相关」。真正要喂给模型的那三五条，得再挑一遍。重排序就是这道复选工序，它拿查询和每条候选逐对比较，重新打分、重排、顺手把不相关的踢掉。一句话结论：重排序是目前投入产出比最高的一类优化，改动小、收益直接，它和混合检索一起构成了当下主流 RAG 的标配。

## 纲要

- 筛选阶段的两类策略，重排序为什么排第一
- 重排序做的两件事：调整顺序与剔除无关
- 它在多路召回之后的位置
- LangChain 里它是压缩器而不是文档转换器
- 压缩器比转换器多出的那个参数
- Cohere 在线模型与 BGE 开源模型的取舍
- 三步装配：建库、建重排器、套压缩检索器
- `CohereRerank` 命名与 `search_type` 的两处笔误
- `top_n` 的默认值怎么让四条变三条
- 自定义压缩器要实现的抽象方法
- MMR 与交叉编码器的本质差别

## 为什么要单独做筛选

前面十几节的优化全部发生在检索之前：改问题的表述、改查询的路由、改索引的结构。这些都做完之后，检索出来的仍然是一批「大概相关」的文档。

向量检索的局限在打分方式上。它把查询和文档各自压成一条向量，算一次余弦相似度。这个分数反映的是「整体语义方向接近」，而不是「这条文档能否回答这个问题」。一个讲微服务的文档和一个问部署配置的问题，向量距离可能很近，但前者答不了后者。

重排序换了一种打分方式：把查询和候选文档拼在一起送进模型，让模型判断这一对文本的相关程度。它看得到词级的对应关系，判断精度明显更高，代价是没法预先算好，只能对少量候选逐对计算。

所以典型结构是两段：向量召回几十条，重排序挑出三五条。前者负责广，后者负责准。

## 重排序做的两件事

素材里对重排序的定义很干脆：见字知其意，对检索到的文档调整顺序。但它同时补了一句常被忽略的话，重排序一般还会增加剔除无关或多余数据这个步骤。

| 动作 | 作用 | 结果 |
|---|---|---|
| 重新打分 | 用更精确的模型算查询与文档的相关度 | 顺序变了 |
| 截断 | 按 `top_n` 只保留前几名 | 条数少了 |
| 去冗余 | 剔除与已选内容高度重复的条目 | 信息密度上升 |

第二条最容易被忽略，因为它看起来像参数细节，实际上它是重排序带来的实际收益之一。少给模型三条无关内容，等于少三条干扰，也省了三条的 token。

## 它在流程里的位置

重排序不是独立环节，它挂在召回的出口上。

```mermaid
flowchart LR
    A["用户查询"] --> B["查询改写"]
    B --> C1["向量检索"]
    B --> C2["关键词检索"]
    B --> C3["其他召回通道"]
    C1 --> D["候选文档列表"]
    C2 --> D
    C3 --> D
    D --> E["合并去重"]
    E --> F["重排序模型<br/>查询与文档逐对打分"]
    F --> G["按分数排序"]
    G --> H["截断到 top_n"]
    H --> I["上下文"]
    I --> J["大语言模型"]
    J --> K["答案"]
```

图里从 C1 到 E 这一段就是前面几节做的多路召回与融合。重排序接在融合之后，输入是一个合并好的候选列表，输出还是一个列表，只是顺序变了、长度短了。

输入的规模决定它的成本。召回十条，它算十次；召回一百条，它算一百次。所以实践中都先用便宜的向量检索把范围压到几十条，再交给重排序。

## 压缩器而不是转换器

这里有个容易记错的地方。重排序的输入是文档列表，输出也是文档列表，看起来和文档转换器 `DocumentTransformer` 很像，但它在 LangChain 里的身份是 `DocumentCompressor`，也就是压缩器。

两者的差别在一个参数上。

| 组件 | 抽象方法 | 是否接收查询 | 典型用途 |
|---|---|---|---|
| `DocumentTransformer` | `transform_documents` | 否 | 清洗、过滤、格式化 |
| `BaseDocumentCompressor` | `compress_documents` | 是 | 重排序、上下文压缩 |

转换器只处理文档本身，它不知道用户在问什么，所以只能做与查询无关的加工。压缩器能拿到查询，因此可以做「针对这个问题，哪几条更相关」的判断。这个参数差异决定了重排序必须走压缩器这条路。

素材还提了一个历史原因：旧版本 LangChain 里不少重排序组件继承的是文档转换器，所以在文档转换的集成列表里也能看到重排序模型。现在两个列表里都可能有，找的时候两边都翻一下。

如果想自己写一个重排序器，只要继承 `BaseDocumentCompressor`，实现 `compress_documents` 即可。它是同步方法，异步版本有默认实现会委托给它，不实现也能跑。

## Cohere 与开源的取舍

市面上可用的重排序模型不多，素材分了两类。

| 方案 | 形态 | 优势 | 局限 |
|---|---|---|---|
| Cohere 在线模型 | 云端 API，按量计费 | 效果好、评分高、免部署 | 付费、服务在海外、延迟受网络影响 |
| BGE 系列开源模型 | 本地部署 | 免费、数据不出内网、延迟稳定 | 需要 GPU 资源、效果略逊 |

素材的判断是学习阶段用 Cohere 的在线模型，注册账号有免费额度，够跑通流程；企业内网部署则用 BGE 这类开源模型，自己起服务。

Cohere 的接口参数很少：模型名、查询、文档列表、`top_n`。模型分英文和多语言两个系列，各带 v2 和 v3 两代，中文业务选多语言 v3。不传 `top_n` 时接口默认返回全部。

## 三步装配

装配成本很低，三段代码就够。先建库。

```python
from langchain.retrievers import ContextualCompressionRetriever
from langchain_cohere import CohereReranker
from langchain_openai import OpenAIEmbeddings
from langchain_weaviate import WeaviateVectorStore
from weaviate.auth import AuthApiKey

dotenv.load_dotenv()

embedding = OpenAIEmbeddings(model="text-embedding-3-small")
db = WeaviateVectorStore(
    client=weaviate.connect_to_wcs(
        cluster_url="https://...",
        auth_credentials=AuthApiKey("..."),
    ),
    index_name="DatasetDemo",
    text_key="text",
    embedding=embedding,
)

rerank = CohereReranker(model="rerank-multilingual-v3.0")
```

这段里嵌入模型用 `text-embedding-3-small`，向量库指向 `DatasetDemo` 集合，里面存的是项目 API 文档。最后一行建重排序器，指定多语言 v3 模型。

要注意这里的类名是 `CohereReranker`，而完整脚本里用的是 `CohereRerank`。按官方包的实际导出，正确的是 `CohereRerank`，画面稿里这个带 r 的写法应当是截图时的笔误，以官方仓库为准。

然后把它套进压缩检索器。

```python
retriever = ContextualCompressionRetriever(
    base_retriever=db.as_retriever(search_type="mm"),
    base_compressor=rerank,
)
```

`ContextualCompressionRetriever` 只有两个参数：`base_retriever` 是被包装的检索器，`base_compressor` 是压缩器。它的工作方式是先让基础检索器取回候选，再把候选交给压缩器重排，最后返回压缩器的输出。

这里也有一处笔误：`search_type="mm"` 应为 `"mmr"`。MMR 是最大边际相关性，少一个 r 会直接报枚举不匹配。完整脚本里是正确的。

最后调用。

```python
search_docs = retriever.invoke("关于 LLMs 应用配置的信息有哪些呢？")
print(search_docs)
print(len(search_docs))
```

`invoke` 接的是查询字符串，返回的是重排后的文档列表。到这里调用方式和普通检索器完全一致，业务代码不需要知道底下多了一层。

## 四条变三条

演示里最有价值的一幕是结果条数的变化。

向量库直接检索返回四条，套上重排序之后返回三条。差别来自 `top_n` 的默认值。

按 Cohere 接口的行为，不传 `top_n` 时返回全部候选。但 `CohereRerank` 这个封装类在构造函数里给 `top_n` 设了默认值三，所以调用方什么都不传的时候，实际生效的是三。

通过追踪可以看到被剔掉的那一条。重排序前四条的顺序是零二、零二四、五八一八、二三二四，重排序后剩下二三二四、零二、五八一八，原来排第二的零二四消失了。它不仅名次下滑，而且直接被截断掉。

这件事说明两点。第一，向量检索的排序和重排序的排序可以差别很大，同一批文档换个打分方式，名次会重排。第二，`top_n` 不是可有可无的参数，它决定了最终喂给模型几条。默认值三适合演示，生产环境要根据上下文预算和候选质量来定。

## MMR 算不算重排序

素材里说 MMR 是重排序中最基础的一种，并且指出它只考虑文档与文档之间的相似性，没有考虑查询与文档的关联。这句话需要修正一下，否则容易误解 MMR 的原理。

$$ \mathrm{MMR} = \arg\max_{d \in R \setminus S} \left[ \lambda \cdot \mathrm{sim}(q, d) - (1-\lambda) \cdot \max_{d' \in S} \mathrm{sim}(d, d') \right] $$

**符号基础**：`q` 是查询，`R` 是候选集合，`S` 是已经选中的集合，`d` 是当前正在评估的候选文档。`sim(q, d)` 是候选与查询的相似度，`max sim(d, d')` 是候选与已选文档中最相似的那一条的相似度，也就是它的冗余程度。`\lambda` 是权重，取 0 到 1，调节相关性与多样性的比例。

**为什么这样算**：把每一项想成一个加减法。第一项是加分，这条文档和问题越像，加得越多；第二项是扣分，这条文档和已经选中的内容越像，扣得越多。每轮挑总分最高的那条放进结果集，然后重新算一遍。效果上就是「挑最相关的，但别和已经挑过的重复」。这像买水果，先挑最想吃的，下一次就避开和手里已经拿的重复的品种，而不是只看哪个看起来最好。

所以 MMR 其实是同时看查询和文档的，只是它用的相似度仍然是向量空间的浅层度量，和重排序模型的判断精度不在一个量级。素材那句话的意思应该是「MMR 主要靠文档间相似度做多样性约束，缺少深度的查询相关性建模」，这样理解才准确。

差别还体现在成本上。MMR 不需要额外模型，纯矩阵运算，几乎免费；交叉编码器式的重排序要调模型，每条候选一次推理。这也是重排序只能作用在少量候选上的原因。

## 目录结构

```text
52-ReRank重排序提升RAG系统效果/
├── 1.Cohere重排序示例.py    # 建库、建重排器、套压缩检索器
└── .env                     # 存放 COHERE_API_KEY 与模型密钥
```

## 代码

完整脚本把三步串在一起，重点看第 1 段里重排器的构造和第 2 段里压缩检索器的两个参数。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
import weaviate
from langchain.retrievers import ContextualCompressionRetriever
from langchain_cohere import CohereRerank
from langchain_openai import OpenAIEmbeddings
from langchain_weaviate import WeaviateVectorStore
from weaviate.auth import AuthApiKey

dotenv.load_dotenv()

# 1.创建向量数据库与重排组件
embedding = OpenAIEmbeddings(model="text-embedding-3-small")
db = WeaviateVectorStore(
    client=weaviate.connect_to_wcs(
        cluster_url="https://mbakeruerziae6psyex7ng.c0.us-west3.gcp.weaviate.cloud",
        auth_credentials=AuthApiKey("ZltPVa9ZSOxUcfafelsggGyyH6tnTYQYJvBx"),
    ),
    index_name="DatasetDemo",
    text_key="text",
    embedding=embedding,
)
rerank = CohereRerank(model="rerank-multilingual-v3.0")

# 2.构建压缩检索器
retriever = ContextualCompressionRetriever(
    base_retriever=db.as_retriever(search_type="mmr"),
    base_compressor=rerank,
)

# 3.执行搜索并排序
search_docs = retriever.invoke("关于LLMOps应用配置的信息有哪些呢？")
print(search_docs)
print(len(search_docs))
```

几处细节值得对照。

第一，`import` 里用的是 `CohereRerank`，这是正确的类名。`langchain_cohere` 这个包是 Cohere 官方维护的独立包，重排序、嵌入、对话都在里面，装它一个就够。

第二，第 2 段的 `search_type="mmr"` 是正确写法。这一步只是给基础检索器定初筛策略，真正决定最终顺序的是后面的压缩器。也就是说 MMR 负责取回一批有多样性的候选，重排序负责在里面挑最相关的几条，两层各管一段。

第三，脚本里没有显式传 `top_n`，所以走的是默认值三。想改成五条，构造时加 `top_n=5` 即可。

第四，密钥没有写死在代码里。`CohereRerank` 会去读环境变量 `COHERE_API_KEY`，也可以在构造时传 `cohere_api_key` 覆盖。素材演示时是把试用密钥写进 `.env` 的。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_cohere` | `CohereRerank` | `model`、`top_n`（默认 3）、`user_agent`、`cohere_api_key` | 压缩器实例 |
| `langchain_cohere` | `CohereRerank.compress_documents` | 文档列表加查询，返回重排后的子集 | `list[Document]` |
| `langchain.retrievers` | `ContextualCompressionRetriever` | `base_retriever`、`base_compressor` | 检索器 |
| `langchain.retrievers.document_compressors` | `BaseDocumentCompressor` | 抽象方法 `compress_documents`，异步版有默认实现 | 压缩器基类 |
| `langchain_weaviate` | `WeaviateVectorStore` | `client`、`index_name`、`text_key`、`embedding` | 向量库实例 |
| `langchain_weaviate` | `as_retriever` | `search_type` 取 `similarity` 或 `mmr` | 检索器 |
| `langchain_openai` | `OpenAIEmbeddings` | `model` 指定嵌入模型 | 嵌入实例 |

## Demo 示例

先装依赖。

```bash
pip install langchain-cohere
```

这个包很小，装起来快。装完把 Cohere 的试用密钥写进 `.env`，键名是 `COHERE_API_KEY`。

```bash
pip install -r requirements.txt
python "study/52-ReRank重排序提升RAG系统效果/1.Cohere重排序示例.py"
```

运行前要确认两件事：`DatasetDemo` 集合里已经有数据，且数据是项目 API 文档。集合空了会返回零条，这时候看不出重排序的效果。

跑通后的输出是三条。把这个结果和直接调 `db.as_retriever().invoke(...)` 的输出对比一下，直接调应该是四条。差的这一条就是被 `top_n` 截掉的，位置大概在中间名次，说明它重排之后掉出了前三。

如果想看完整的打分过程，把 `top_n` 调大，比如设成十，这时不会再截断，可以对比重排前后名次的变化。

## 面试可能被问到的问题

**重排序解决什么问题？**

解决向量召回的精度不足。向量检索只保证语义方向接近，重排序用更精确的模型逐对判断查询与文档的相关度，重新排序并截断，把最相关的几条喂给模型。

**重排序一般做哪两件事？**

调整顺序和剔除。前者按更精确的分数重排，后者按 `top_n` 截断，顺带去重。条数变少常常被忽略，但它直接减少了模型的干扰和 token 消耗。

**为什么不能只用重排序，不用向量检索？**

成本。重排序要对每一对查询和文档做一次模型推理，候选几十条就是几十次。向量检索可以预先建索引，一次查询毫秒级。所以只能用向量检索做粗筛，重排序做精排。

**重排序在 LangChain 里的身份是什么？**

`DocumentCompressor`，压缩器。它虽然输入输出都是文档列表，但因为要接收查询参数，所以归在压缩器这一类，不归在文档转换器里。

**压缩器和转换器的差别在哪？**

`compress_documents` 接收查询，`transform_documents` 不接收。有查询才能判断相关性，所以重排序只能做成压缩器。

**`ContextualCompressionRetriever` 干什么？**

把任意的检索器和任意的压缩器组合起来。先让检索器取候选，再把候选交给压缩器重排，对调用方暴露成普通检索器的接口。

**它的两个参数是什么？**

`base_retriever` 是被包装的检索器，`base_compressor` 是压缩器。前者负责召回，后者负责筛选。

**为什么结果从四条变成了三条？**

`CohereRerank` 给 `top_n` 设了默认值三，不显式传的时候按三截断。被截掉的那条在重排后掉出了前三，说明它和查询的相关度确实低于其他三条。

**top_n 应该怎么设？**

按上下文预算和候选质量定。给模型的上下文越长、候选质量越参差，`top_n` 可以设小一些；需要模型综合多段信息时设大一些。演示的默认值三只是巧合，不是推荐值。

**Cohere 和开源模型怎么选？**

学习和小规模验证用 Cohere 在线模型，注册有免费额度，不用管部署。企业内部、数据不能出内网、要求稳定延迟的场景，用 BGE 这类开源模型本地部署。

**中文业务该选哪个模型？**

多语言系列的 v3 版本。英文系列对中文的分词和语义覆盖不足，效果会掉。

**自定义重排序器怎么写？**

继承 `BaseDocumentCompressor`，实现 `compress_documents` 方法，接收文档列表和查询，返回筛选后的列表。异步版本有默认实现，按需覆写。

**MMR 和重排序是什么关系？**

MMR 是一种轻量的重排策略，用向量相似度同时约束相关性和多样性，不需要额外模型。它和交叉编码器式的重排序不是一回事，精度差一个量级，成本也差一个量级。

**MMR 里 lambda 起什么作用？**

调节相关性与多样性的权重。取大偏重相关性，取小偏重多样性。取 1 退化成纯相似度排序，取 0 只看和已选内容的差异。

**重排序为什么会放在混合检索之后？**

混合检索解决的是召回覆盖面，把向量和关键词两路结果合起来，避免漏检。重排序解决的是排序精度。先保证不漏，再保证排得准，顺序不能反。

**重排序有什么代价？**

延迟和费用。每条候选一次模型推理，候选越多越慢越贵。所以候选池要控制在几十条，且要考虑接口的网络延迟，海外服务的响应时间不稳定。

## 参考文档

- [Cohere Rerank 文档](https://docs.cohere.com/docs/rerank-overview)：对应模型版本、`top_n` 与请求参数
- [LangChain 检索器概念](https://python.langchain.com/docs/concepts/retrievers/)：对应压缩检索器与检索器接口
- [BGE Reranker 模型页](https://huggingface.co/BAAI/bge-reranker-large)：对应开源本地部署方案

## 总结

本篇围绕筛选阶段的重排序策略，要点如下。

- **定位**：筛选阶段第一策略，性价比最高，通常与混合检索搭配，是当下主流 RAG 的标配组合。
- **两个动作**：用更精确的模型重排顺序，按 `top_n` 截断去冗余，条数变少本身就是收益。
- **两段式结构**：向量检索负责广召回，重排序负责精排，前者可预建索引，后者只能逐对推理。
- **组件归属**：它是 `DocumentCompressor` 而非 `DocumentTransformer`，差别就在能否接收查询参数。
- **装配三步**：建向量库、建 `CohereRerank`、用 `ContextualCompressionRetriever` 套起来。
- **两个坑**：类名是 `CohereRerank` 不是 `CohereReranker`，`search_type` 是 `mmr` 不是 `mm`。
- **默认值陷阱**：`top_n` 默认三，四条变三条不是丢数据，是截断，生产环境必须显式设定。

相关度：100%。是否需要继续：否。代码是否可运行：是。

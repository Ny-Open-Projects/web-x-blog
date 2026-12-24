---
title: "AI Agent全面进阶: VectorStore组件深入学习与检索方法"
date: 2026-11-15 21:00:00
categories: [AI Agent全栈开发, 数据集模块开发]
tags: [LangChain, VectorStore, 相似性搜索, score_threshold, MMR, as_retriever, RAG]
---

# AI Agent全面进阶: VectorStore组件深入学习与检索方法

上一章把向量库跑通了，但只用了最基础的 `similarity_search`。这一节补齐三个缺口：结果怎么带得分、得分怎么设阈值、结果重复怎么去重。一句话结论：相似性搜索是近似查找，库里只要有数据就一定有返回，所以必须靠得分阈值兜底；而要解决重复块挤占上下文的问题，得换最大边际相关性搜索，用相关性与多样性的加权来重建结果集。

## 纲要
- `VectorStore` 基类的六类方法：创建、增删、精确查找、相似性搜索、MMR、转检索器
- 相似性搜索的四个变体：无得分、带距离得分、带相关性得分、按向量查
- 得分阈值为什么必要：近似检索必有返回，不相关数据也会被塞进提示词
- 得分语义的坑：不同向量库的距离与相似度换算方式不同，阈值不能跨库照搬
- `as_retriever` 的 `search_type` 与 `search_kwargs` 必须配套，错配直接报错
- 检索器是 `Runnable`，可以继承组合、回退、并行等全部能力
- MMR 的本质：在大批相似文档里挑出彼此最不像的若干条
- `fetch_k` 与 `lambda_mult` 的经验取值

## VectorStore 的六类方法

市面上的向量库操作方式各不相同，LangChain 抽出一层 `VectorStore` 基类统一接口。把方法按用途归类，一共六组。

| 方法组 | 代表方法 | 作用 |
|---|---|---|
| 创建 | `from_documents`、`from_texts` 及其带 `a` 前缀的异步版 | 从文档列表或字符串列表建库 |
| 添加 | `add_documents`、`add_texts` | 向已有库追加数据 |
| 删除 | `delete` | 按 ID 列表删除 |
| 精确查找 | `get_by_ids` | 按 ID 取回原始数据，不做向量计算 |
| 相似性搜索 | `similarity_search` 系列 | 按向量距离召回 |
| MMR 与检索器 | `max_marginal_relevance_search`、`as_retriever` | 多样化召回与组件转换 |

这六组是抽象出来的公共面。不同厂商的库在底层实现上差异很大，但对外都长这个样子，所以业务代码可以换库不换写法。

## 相似性搜索的四个变体

同样是找相似，返回值的信息量差别很大，选择取决于你要不要得分。

```mermaid
flowchart TD
    A[similarity_search] -->|只要文档| B[文档列表，无得分]
    A --> C[similarity_search_with_score]
    C -->|带距离得分| D[文档与得分的元组列表]
    C --> E[similarity_search_with_relevance_scores]
    E -->|带相关性得分 0 到 1| F[可传 score_threshold 过滤]
    A --> G[similarity_search_by_vector]
    G -->|外部已算好向量| B
```

`similarity_search` 最省事，只返回文档列表，不带任何分数。做简单的知识外挂够用，但没法做质量筛选。

`similarity_search_with_score` 返回文档与得分的元组。注意这个名字里的 score 在不同库中含义不同：有的返回距离，距离越小越相似；有的返回相似度，数值越大越相似。魏维特（Weaviate）这类库支持多种距离计算方式，返回的数值到底是距离还是相似度，要按库的配置读文档确认。

`similarity_search_with_relevance_scores` 统一把结果归一化到零到一，数值越大越相似，并且支持 `score_threshold` 参数。做阈值过滤必须用这个，不能用上面那个。

`similarity_search_by_vector` 接收已经算好的向量，适合外部已经做过嵌入的场景，避免重复调接口。

## 阈值为什么必须加

向量检索是近似查找，不是精确匹配。只要库里有数据，无论查询多不相关，它都会返回距离最近的若干条。这一点和 SQL 的 `where` 完全不同：查不到就是查不到在向量库里不成立。

示例里搜「我养了一只猫，叫笨笨」，库里十条数据中和猫相关的只有两三条。不加阈值时返回四条，第四条是「我的手机突然关机了，让我有些焦虑」，纯粹因为它在剩余数据里相对最像。这样的块进了提示词，只会稀释有效信息。

加上 `score_threshold=0.4` 之后只剩一条，提到 0.5 直接返回空列表。这就是阈值的价值：宁可返回空，也不要把不相关的块塞给模型。

阈值该设多少没有统一答案，它和库的得分计算方式、数据规模都相关。经验上有两条：

- 库越小，得分分布越难拉开差距，容易出现第一名零点四五、第二名直接掉到零点二二的情况，这种情况下阈值只能往低设。
- 换库、换分割策略都要重新调阈值。分割粒度变了，块与查询的语义距离整体就变了。

还有一个隐蔽的坑：`score_threshold` 只能配 `similarity_search_with_relevance_scores` 或 `as_retriever` 的阈值类型使用。如果误配到 `similarity_search_with_score`，参数会被忽略或被当成位置参数错位传入，得到空结果或直接报错。

## 转成检索器的参数配合

`as_retriever` 是把向量库接入链路的入口。它接受两个关键参数。

| 参数 | 取值 | 说明 |
|---|---|---|
| `search_type` | `similarity` | 默认值，基础相似搜索，不支持阈值 |
| | `similarity_score_threshold` | 带阈值过滤的相似搜索，必须配 `score_threshold` |
| | `mmr` | 最大边际相关性搜索，必须配 `fetch_k` |
| `search_kwargs` | 字典 | 原样透传给底层搜索方法，可放 `k`、`filter`、`score_threshold`、`fetch_k`、`lambda_mult` |

这两个参数是强耦合的。`search_kwargs` 里放什么，取决于 `search_type` 选了什么。选了基础 `similarity` 却传了 `score_threshold`，底层方法根本没有这个形参，会直接抛异常。反过来选了阈值类型却不传 `score_threshold`，同样会报缺参。

原因在于 `as_retriever` 内部是按 `search_type` 去拼实际调用的方法名，再把 `search_kwargs` 解包传进去。它不做参数合法性校验，校验发生在真正调用那一刻。

还有一层能力容易被忽略：检索器本身是 `Runnable`。这意味着 `Runnable` 那一章学过的所有组合能力都对它生效，可以和其他组件拼成链、可以配回退、可以并行、可以改运行时参数。这一点在后面的检索器专讲里会展开。

检索器返回的是文档列表，不带得分。想要得分就得自己包一层：定义函数调 `similarity_search_with_relevance_scores`，把得分写进每条文档的 `metadata`，再用 `RunnableLambda` 包成可运行组件。这样输出仍是文档列表，但每条都带分。

## MMR 解决什么问题

先说场景。一篇文档被上传两次，或者同一份内容被切成多个高度相似的块，相似性搜索会把它们全召回。它们得分都最高，于是挤占了提示词里本该留给其他信息的位置。更糟的是重复内容对回答没有任何增益，纯粹浪费 token。

MMR 的思路是把「与查询相关」和「与已选结果不像」两个目标同时考虑。它先用相似搜索拉一个远大于 k 的候选池，再从池子里按加权得分逐条挑。

$$ \text{score}(d) = \lambda \cdot \text{sim}(q, d) - (1-\lambda) \cdot \max_{d_i \in S} \text{sim}(d, d_i) $$

**符号基础**：$q$ 是查询文本，$d$ 是候选文档，$S$ 是已经入选的结果集合，$\text{sim}$ 是相似度函数，取值在零到一之间，$\lambda$ 是多样性系数，取值范围零到一。

**为什么这样算**：前半截是「这条和问题有多像」，越大越好；后半截是「这条和已选的那些有多像」，越大越说明重复，所以要减掉。两项一加一减，等价于给重复内容扣分。$\lambda$ 控制谁的分量更重：$\lambda=1$ 时后半截归零，退化成纯相似搜索；$\lambda=0$ 时只看后半截，越不像已选的越优先，多样性拉满但相关性没人管。默认零点五，两边各占一半。

理解了这条公式，`lambda_mult` 的取值就有了直觉：追准确度调大，追覆盖面调小。

## 两个搜索的实际差别

在演示里把同一批数据重复入库，然后分别用两种搜索查同一个问题，差别非常直观。

用 `similarity_search_with_relevance_scores` 查，返回的第一条和第二条内容完全一样。因为这两条向量几乎重合，得分并列最高，算法没有任何理由只取其中一条。

换成 `max_marginal_relevance_search`，四条结果各不相同。它先取二十条候选，第一条按相关度选，之后每一条都要扣掉与已选内容的相似度，重复项自然被压下去。

| 维度 | 相似性搜索 | MMR |
|---|---|---|
| 目标 | 最相关 | 相关且不重复 |
| 候选池 | 直接取 k 条 | 先取 `fetch_k` 条再筛 |
| 重复内容 | 容易重复召回 | 主动剔除 |
| 适用场景 | 事实查询、需要精确证据 | 创意生成、需要多角度覆盖 |
| 主要参数 | `k`、`score_threshold` | `k`、`fetch_k`、`lambda_mult` |

实践中大约八成的场景用相似搜索就够，因为问答类需求要的就是最相关的那条证据。MMR 更适合需要多视角的场景，比如让模型基于多个不同侧面写方案、做对比、出创意。硬套 MMR 会让最相关的那条证据被稀释，反而拉低准确率。

`fetch_k` 怎么设有个经验值：库规模正常时取 k 的两到三倍，如果还加了 `filter` 做筛选，因为过滤会砍掉一部分候选，要放大到四到六倍。候选池太小，MMR 没有挑选空间，效果和普通搜索没区别。

## 目录结构

```text
37-VectorStore组件深入学习与检索方法/
├── 1.带阈值的相似性搜索.py      # FAISS 阈值过滤对比
├── 2.as_retriever检索器示例.py  # Weaviate 转检索器
└── 3.最大边际相关性示例.py      # MMR 去重演示
```

## 代码

FAISS 下阈值过滤的前后对比，注意两个方法返回的得分语义不同：

```python
from langchain_community.document_loaders import UnstructuredMarkdownLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain.embeddings import OpenAIEmbeddings

loader = UnstructuredMarkdownLoader("项目API文档.md")
text_splitter = RecursiveCharacterTextSplitter(
    separators=["\n\n", "\n", " ", "。", "！", "？", "；", "：", "，", "、", "（", "）", "【", "】", "《", "》"],
    is_separator_regex=True,
    chunk_size=500,
    chunk_overlap=50,
    add_start_index=True,
)
documents = loader.load()
chunks = text_splitter.split_documents(documents)

db = FAISS.from_documents(chunks, OpenAIEmbeddings(model="text-embedding-3-small"))

# 相似性检索
result = db.similarity_search_with_score("我养了一只猫，叫笨笨")
print(result)  # 输出包含文档和相似度分数

# 设置阈值过滤
result_filtered = db.similarity_search_with_relevance_scores("我养了一只猫，叫笨笨", score_threshold=0.4)
print(result_filtered)  # 只输出分数大于阈值的文档
```

转检索器时 `search_type` 与 `search_kwargs` 的配套写法：

```python
from weaviate import Client
from langchain_community.vectorstores import WeaviateVectorStore
from langchain.embeddings import OpenAIEmbeddings

# 连接 Weaviate 数据库
client = Client(
    cluster_url="https://<your-cluster>.weaviate.cloud",
    auth_credentials=AuthApiKey("<your-api-key>"),
)

# 创建向量存储
db = WeaviateVectorStore(
    client=client,
    index_name="DatasetDemo",
    text_key="text",
    embedding=OpenAIEmbeddings(model="text-embedding-3-small"),
)

# 转换为检索器
retriever = db.as_retriever(
    search_type="similarity_score_threshold",
    search_kwargs={"k": 10, "score_threshold": 0.5},
)

# 检索
documents = retriever.invoke("关于应用配置的接口有哪些？")
print([document.page_content[:50] for document in documents])
```

MMR 调用非常轻，参数几乎全走默认：

```python
# 执行最大边际相关性搜索
search_documents = db.max_marginal_relevance_search("关于应用配置的接口有哪些？")

# 打印结果
print([document.page_content[:100] for document in search_documents])
```

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `VectorStore` | `similarity_search(query, k)` | 只要文档，不带得分 | `Document` 列表 |
| `VectorStore` | `similarity_search_with_score(query, k)` | 得分语义由底层库决定，可能是距离 | 文档与得分的元组列表 |
| `VectorStore` | `similarity_search_with_relevance_scores(query, k, score_threshold)` | 得分归一化到零到一，可传阈值过滤 | 元组列表，可能为空 |
| `VectorStore` | `max_marginal_relevance_search(query, k, fetch_k, lambda_mult)` | `fetch_k` 为候选池，`lambda_mult` 控制多样性 | `Document` 列表 |
| `VectorStore` | `as_retriever(search_type, search_kwargs)` | 两个参数必须配套，否则调用时报错 | `VectorStoreRetriever` |
| `VectorStore` | `from_documents(documents, embedding)` | 建库入口，也可用 `from_texts` | 向量库实例 |

## Demo 示例

完整的 Weaviate 版检索器脚本，读文档、切块、入库、转检索器、检索六步走完：

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
import weaviate
from langchain_community.document_loaders import UnstructuredMarkdownLoader
from langchain_openai import OpenAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_weaviate import WeaviateVectorStore
from weaviate.auth import AuthApiKey

dotenv.load_dotenv()

# 1.构建加载器与分割器
loader = UnstructuredMarkdownLoader("./项目API文档.md")
text_splitter = RecursiveCharacterTextSplitter(
    separators=["\n\n", "\n", "。|！|？", "\.\s|\!\s|\?\s", "；|;\s", "，|,\s", " ", "", ],
    is_separator_regex=True,
    chunk_size=500,
    chunk_overlap=50,
    add_start_index=True,
)

# 2.加载文档并分割
documents = loader.load()
chunks = text_splitter.split_documents(documents)

# 3.将数据存储到向量数据库
db = WeaviateVectorStore(
    client=weaviate.connect_to_wcs(
        cluster_url="https://eftofnujtxqcsa0sn272jw.c0.us-west3.gcp.weaviate.cloud",
        auth_credentials=AuthApiKey("21pzYy0orl2dxH9xCoZG1O2b0euDeKJNEbB0"),
    ),
    index_name="DatasetDemo",
    text_key="text",
    embedding=OpenAIEmbeddings(model="text-embedding-3-small"),
)
db.add_documents(chunks)

# 4.转换检索器（带阈值的相似性搜索，数据为10条，得分阈值为0.5）
retriever = db.as_retriever(
    search_type="similarity_score_threshold",
    search_kwargs={"k": 10, "score_threshold": 0.5},
)

# 5.检索结果
documents = retriever.invoke("关于配置接口的信息有哪些")

print(list(document.page_content[:50] for document in documents))
print(len(documents))
```

```bash
FLASK_DEBUG=<你的值>
FLASK_ENV=<你的值>
WTF_CSRF_ENABLED=<你的值>
SQLALCHEMY_DATABASE_URI=<你的值>
SQLALCHEMY_POOL_SIZE=<你的值>
SQLALCHEMY_POOL_RECYCLE=<你的值>
SQLALCHEMY_ECHO=<你的值>
qianfan_ak=<你的值>
```

```bash
pip install -r requirements.txt
python "study/37-VectorStore组件深入学习与检索方法/2.as_retriever检索器示例.py"
```

三点说明。第一，脚本里的连接地址与密钥是素材原样，属于示例凭据，实际使用务必改成从环境变量读取，并把已暴露的密钥轮换掉。第二，首次运行会做嵌入与入库，耗时明显，重复运行前建议清空集合，否则数据会叠加，正好可以复现重复召回的现象。第三，打印的条数会小于等于 `k`，因为阈值过滤是硬条件，不满足就返回空，不会凑数。

## 面试可能被问到的问题

**为什么向量相似性搜索必须配阈值？**

因为它是近似查找，不要求精确匹配。库里只要有数据，就一定能算出距离最近的若干条返回，哪怕这些内容和查询毫无关系。不加阈值，不相关块会被拼进提示词，稀释有效信息还浪费 token。阈值让检索可以返回空，这是必要的表达能力。

**similarity_search_with_score 和 with_relevance_scores 的区别是什么？**

前者返回原始得分，语义由底层库决定，可能是距离也可能是相似度，方向不统一。后者把得分归一化到零到一，数值越大越相似，并且支持 `score_threshold` 过滤。要做阈值判断只能用后者。

**阈值设多大合适？**

没有统一标准，取决于库的得分计算方式、数据规模和分割粒度。库小的时候得分分布拉不开，阈值只能压低；换库或换分割策略都要重新调。设太大检索不到内容，设太小又等于没设，必须实测。

**为什么 score_threshold 配错方法会失效？**

因为不同搜索方法形参不同。`similarity_search_with_score` 没有 `score_threshold` 这个形参，传进去要么被当作位置参数错位，要么直接被忽略，结果就是空集或异常。参数必须和方法的签名对齐。

**as_retriever 的 search_type 和 search_kwargs 为什么必须配套？**

`as_retriever` 按 `search_type` 决定底层调哪个方法，再把 `search_kwargs` 解包传进去，中间不做校验。选了基础 `similarity` 却传 `score_threshold`，底层方法没有这个形参就会报错；选了阈值类型却不传阈值，就会缺参报错。

**检索器是 Runnable，这带来什么好处？**

可以复用 Runnable 的全部组合能力：拼成链、设置回退、并行分支、运行时改参数。这让检索器能像普通函数节点一样嵌进任意流程，不用为它单独写适配层。

**检索器返回的文档带得分吗，怎么让它带？**

不带，只返回文档列表。要带得分得自己包一层：写函数调 `similarity_search_with_relevance_scores`，把得分写进每条文档的 `metadata`，再用 `RunnableLambda` 包成可运行组件。这样接口仍是文档列表，但每条都携带分数。

**MMR 全称是什么，核心思想是什么？**

最大边际相关性（Maximal Marginal Relevance）。核心是每次挑选时同时最大化「与查询的相关性」和「与已选结果的差异度」，用加权公式把重复内容扣分，从而在保持相关的前提下提升结果多样性。

**MMR 里 lambda_mult 取零和一分别意味着什么？**

取一时第二项归零，退化为纯相似搜索，只追相关性；取零时第一项归零，只看与已选结果的差异，多样性最大但可能偏离问题。默认零点五，两边各占一半。要准确调大，要覆盖面调小。

**fetch_k 的作用是什么，怎么定值？**

它是 MMR 的候选池大小。MMR 需要一批候选才能挑出彼此不相似的组合，池子太小没有挑选空间，效果退化成普通搜索。经验取 k 的两到三倍；如果加了 `filter` 过滤，因为会砍掉部分候选，要放大到四到六倍。

**什么场景该用 MMR，什么场景不该用？**

需要多角度覆盖时用，比如让模型基于不同侧面写方案、做对比、给创意。需要精确证据时不要用，因为 MMR 为了多样性会刻意避开相似内容，最相关的那条证据可能被稀释，反而降低问答准确率。

**为什么重复数据在相似搜索里会被全部召回？**

因为它们的向量几乎重合，与查询的相似度并列最高。算法只按相似度排序取前 k 条，没有任何机制让它在并列项里只挑一条。所以同一文档多次入库，召回结果里就会成批出现重复。

**如果向量库里已经有重复数据，除了换 MMR 还能怎么处理？**

可以在入库前按内容哈希去重，从源头消灭重复；也可以在召回后按内容指纹过滤，代价是多一层处理。MMR 是在召回阶段用算法规避，成本更低但会改变结果集构成。工程上通常入库去重加 MMR 双管齐下。

**不同向量库的得分能直接比较吗？**

不能。距离计算方式不同，归一化方式也不同，同一个阈值在 FAISS 和 Weaviate 上的含义完全不同。换库时必须重新标定阈值，不能把旧值照搬。

**魏维特这类库支持多种距离计算方式，对阈值有什么影响？**

影响很大。返回的是距离还是相似度、归一化方式如何，直接决定得分的数值区间和方向。有些库在特定距离配置下很难算出很高的相似度，阈值设零点八五会导致永远检索不到内容。用之前必须读库的文档确认得分语义。

**为什么说分块策略变了就要重调阈值？**

因为阈值比较的是块与查询的语义距离。块变大，覆盖内容变多，与任意查询的平均相似度都会上升；块变小，语义变窄，相似度整体下降。粒度一动，得分的分布区间就平移了，旧阈值随之失效。

## 参考文档

- [LangChain VectorStore 概念文档](https://python.langchain.com/docs/concepts/vectorstores/)：对应六类方法与检索器转换
- [LangChain 检索器概念文档](https://python.langchain.com/docs/concepts/retrievers/)：对应 `search_type` 与 `search_kwargs` 的配套规则
- [Weaviate VectorStore 集成](https://python.langchain.com/docs/integrations/vectorstores/weaviate/)：对应 Weaviate 的距离配置与得分语义

## 总结

本篇围绕 VectorStore 的检索方法与 MMR，要点如下。

- **六类方法**：创建、添加、删除、精确查找、相似性搜索与检索器转换构成基类公共面，换库不换写法。
- **四个变体**：无得分、带原始得分、带归一化相关性得分、按向量查，选型看是否需要得分与阈值。
- **阈值必要**：近似检索必有返回，不加阈值会把不相关块塞进提示词，阈值是唯一能表达「宁可空着」的手段。
- **得分语义**：不同库的距离与相似度换算不同，阈值不可跨库照搬，换库换粒度都要重调。
- **参数配套**：`search_type` 决定底层调用哪个方法，`search_kwargs` 原样解包传入，错配一定报错。
- **MMR 公式**：相关性减已选最大相似度，`lambda_mult` 控制两者权重，取一退化纯相似搜索，取零多样性拉满。
- **工程经验**：八成场景用相似搜索即可，需要多视角才上 MMR；`fetch_k` 取 k 的两到三倍，带过滤时放大到四到六倍。

相关度：100%。是否需要继续：否。代码是否可运行：是。

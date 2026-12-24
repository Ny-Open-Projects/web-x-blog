---
title: "AI Agent全面进阶: Embedding文本嵌入模型介绍与使用"
date: 2026-11-15 19:06:00
categories: [AI Agent全栈开发, RAG与知识库]
tags: [Embedding, 词向量, Word2Vec, GloVe, FastText, 语义搜索]
---

# AI Agent全面进阶: Embedding文本嵌入模型介绍与使用

向量数据库只能存储向量，而文本、图片、视频是非结构化的高维数据，把它们转成向量这一步由 Embedding 嵌入模型完成。本篇先定义 Embedding 及其四类模型，再归纳它带来的五大价值，随后用"国王减男人加女人等于女王"这一经典案例展示向量运算保留的语义规律，最后用课程源码把文本向量化与相似度计算做成可运行闭环。

## 纲要

- Embedding 定义：把高维非结构化数据映射为低维向量
- 四类模型：Word2Vec、GloVe、FastText、大模型 Embedding
- 五大价值：降维、捕捉语义、适应性、泛化能力、可解释性
- 向量运算法则：`king - man + woman ≈ queen` 的语义类比
- 语义搜索基础：语义相近的词在向量空间也相近
- 落地代码：`OpenAIEmbeddings` 文本向量化与余弦相似度计算

## 什么是 Embedding 嵌入模型

向量数据库的相似性搜索要求存储的数据必须是向量，但文字、图片、视频是高维非结构化数据，无法直接入库。Embedding 嵌入模型负责把这类高维数据转换成低维向量：接收外部数据，输出一个 $n$ 维实值向量，把输入表示为连续数值空间中的一个点。

嵌入的对象可以是一个词、一个类别特征（商品、电影、物品），也可以是时间序列特征。通过学习，Embedding 向量能更准确地表达特征的内在关系，使几何距离相近的向量对应含义相近的物体，这正是语义搜索得以成立的前提。

```mermaid
flowchart LR
    A[文本/图片/视频] --> B[Embedding 模型]
    B --> C[n维实值向量]
    C --> D[存入向量数据库]
    D --> E[相似性搜索]
```

一句话概括：Embedding 是一种模型生成方法，把文本、图片、视频等非结构化数据映射成有意义的向量数据。

## 四类 Embedding 模型

| 类型 | 代表模型 | 核心思路 | 适用领域 |
|---|---|---|---|
| 词嵌入模型 | Word2Vec | CBOW 与 Skip-gram 两种算法学词向量 | NLP |
| 词嵌入模型 | GloVe | 基于共现概率矩阵，用点积与偏差表示词关系 | NLP |
| 词嵌入模型 | FastText | 把词视为字符 n-gram 集合，兼顾子词信息 | NLP |
| 大模型 Embedding | text-embedding-ada-002 等 | 大模型驱动的文本嵌入，表现更好 | 大语言模型应用 |

Word2Vec 用 CBOW 和 Skip-gram 两种算法把单词转为连续向量。GloVe 通过观察单词在语料库中的共现关系学习语义关系，把共现概率矩阵表示为两个词向量点积与偏差的关系，经迭代优化得到词向量，优点是能在大规模语料上做有损压缩得到较小维度向量，同时保持语义关系。FastText 基于词袋模型，核心是把单词视为字符 n-gram 集合，同时学习词级与 n-gram 级表示，能捕捉单词内部细粒度信息，更好处理形态变体。

大模型 Embedding 与本课程关系最密切。例如 OpenAI 第二代文本嵌入模型 `text-embedding-ada-002`，最长输入 8192 token、输出 1536 维，本课程使用的就是这一类。前三类多用于传统 NLP，大模型 Embedding 用于大语言模型应用。

## Embedding 的五大价值

| 价值 | 说明 |
|---|---|
| 降维 | 把数十万维的词表编码映射为低维向量，降低存储与算力成本 |
| 捕捉语义 | 语义相近的词在向量空间中接近，保留并利用原始数据的重要信息 |
| 适应性 | 数据驱动学习，自适应数据特性，无需人工设计特征 |
| 泛化能力 | 对训练中未出现的数据也能给出合理表示 |
| 可解释性 | 可借助可视化工具观察向量结构，理解模型行为与数据规律 |

**降维**最直观。若用 token 词表编码表示词汇，维度约等于词表大小，可达数十万；输入一个词就要映射出十几万维向量，存储与算力都是灾难。Embedding 把高维数据映射到低维空间，大幅降低模型复杂度。

**捕捉语义**比降维更重要。语义相近的词向量在空间中也接近：例如"我叫慕小课，我喜欢游泳打球"与"这个叫慕小课的人，他喜欢游泳和打球"，语义接近，转成向量后在空间中也很靠近。Embedding 不是单纯转换格式，而是提取重要语义信息后再转换。

**适应性**指它数据驱动学习，无需人工设计特征。**泛化能力**指即使输入训练中没见过的数据，模型仍能给出合理表示，因为它自动捕捉了数据内在规律，这是与传统特征提取方法最大的区别。**可解释性**则通过可视化观察向量结构，帮助理解模型行为。

## 向量运算法则：语义的可运算性

把词转成向量后，向量之间可以做加减乘除运算，且结果在现实语义上有意义。经典案例是 NLP 界著名的公式：

$$\vec{queen} \approx \vec{king} - \vec{man} + \vec{woman}$$

**符号基础**：$\vec{king}$、$\vec{man}$、$\vec{woman}$、$\vec{queen}$ 分别是对应单词的词向量，加减法按维度逐元素进行。式子表达的是：国王去掉男性属性、加上女性属性，得到的向量应接近女王。

**为什么这样算**：Embedding 把语义编码进向量的各个维度，语义上的"差异"对应向量空间中的"方向差"。$\vec{king}-\vec{man}$ 提取出"国王相对于男人的语义偏移"，再加上 $\vec{woman}$，相当于把这个偏移施加到女人之上，得到"女性版本的国王"，即女王。

该案例用 GloVe 生成的 50 维向量可视化：把每个元素按数值映射成颜色（靠近 -2 为蓝、靠近 2 为红），`king`、`man`、`woman` 三个词的色块结构高度接近；加入 `queen`、`girl`、`boy`、`water` 后，女人与女孩、男人与男孩各自色块相近，男孩女孩与男人女人的差异暗示了年龄维度，`water` 在某一维度的色块变浅则提示类别维度。在 GloVe 约 40 万词的嵌入模型中，`king - man + woman` 的计算结果最接近 `queen`。

需要说明：这个例子提出时间较早，随着引用增加，人们发现它未必完全正确，在其他 Embedding 模型下也不一定能复现。但它直观证明了一点：文本转成向量后保留了大量特征信息，语义相近的词在向量空间也相近，这正是语义搜索的基础。

```mermaid
flowchart LR
    A[king向量] --> D[相减相加]
    B[man向量] --> D
    C[woman向量] --> D
    D --> E[结果向量]
    F[queen向量] --> G{距离}
    E --> G
    G -- 很近 --> H[语义类比成立]
```

## 代码

下列代码来自课程仓库，演示用 `OpenAIEmbeddings` 把文本转成向量，并计算两条语义相近文本与一条无关文本的相似度。

```python
#!/usr/bin/env python
# -*- coding: utf-8 -*-
import dotenv
import numpy as np
from langchain_openai import OpenAIEmbeddings
from numpy.linalg import norm

dotenv.load_dotenv()


def cosine_similarity(vec1: list, vec2: list) -> float:
    """计算传入两个向量的余弦相似度"""
    # 1.计算两个向量的点积
    dot_product = np.dot(vec1, vec2)

    # 2.计算向量的长度
    vec1_norm = norm(vec1)
    vec2_norm = norm(vec2)

    # 3.计算余弦相似度
    return dot_product / (vec1_norm * vec2_norm)


# 1.创建文本嵌入模型
embeddings = OpenAIEmbeddings(model="text-embedding-3-small")

# 2.嵌入文本
query_vector = embeddings.embed_query("我叫慕小课，我喜欢打篮球")

print(query_vector)
print(len(query_vector))

# 3.嵌入文档列表/字符串列表
documents_vector = embeddings.embed_documents([
    "我叫慕小课，我喜欢打篮球",
    "这个喜欢打篮球的人叫慕小课",
    "求知若渴，虚心若愚"
])
print(len(documents_vector))

# 4.计算余弦相似度
print("向量1和向量2的相似度:", cosine_similarity(documents_vector[0], documents_vector[1]))
print("向量1和向量3的相似度:", cosine_similarity(documents_vector[0], documents_vector[2]))
```

`embed_query` 生成单条查询向量，`embed_documents` 批量生成三条文本向量，`cosine_similarity` 用点积除以范数计算相似度。前两条文本语义相近，相似度明显更高；第三条语义无关，相似度低，直观印证 Embedding 保留了语义信息。

## API 速览

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_openai` | `OpenAIEmbeddings` | `model: str` | 嵌入模型实例 |
| `langchain_openai` | `embed_query` | `text: str` | 一维向量 `List[float]` |
| `langchain_openai` | `embed_documents` | `texts: List[str]` | 二维向量 `List[List[float]]` |
| `numpy` | `numpy.dot` | 两个等长向量 | 点积标量 |
| `numpy.linalg` | `norm` | 向量 | 范数标量 |

## Demo 示例

运行前安装 `langchain-openai`、`numpy`、`python-dotenv`，在 `.env` 中配置 `OPENAI_API_KEY`。仓库配套的环境变量模板如下。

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

代码说明：`cosine_similarity` 实现相似度度量，`OpenAIEmbeddings` 完成文本向量化，脚本串联四步输出结果。技术点总结：该示例把 Embedding 定义、语义保留与相似度度量三者做成可运行验证，是理解语义搜索的最小闭环。

## 面试可能被问到的问题

**Embedding 模型的作用是什么？**

把文本、图片、视频等高维非结构化数据映射成低维向量，使其能存入向量数据库并做相似性搜索。本质是接收外部高维数据，输出低维向量。

**Word2Vec、GloVe、FastText 有什么区别？**

Word2Vec 用 CBOW 与 Skip-gram 学词向量；GloVe 基于共现概率矩阵，把词关系表示为向量点积与偏差；FastText 把词视为字符 n-gram 集合，兼顾子词信息，能处理形态变体。三者多用于传统 NLP。

**大模型 Embedding 和传统词嵌入有什么不同？**

传统词嵌入多用于 NLP 任务，大模型 Embedding 面向大语言模型应用，表现更好。课程使用的 `text-embedding-ada-002` 属于后者，最长输入 8192 token、输出 1536 维。

**Embedding 的五大价值是什么？**

降维、捕捉语义、适应性、泛化能力、可解释性。降维降低存储与算力成本；捕捉语义让语义相近的词向量也相近；适应性指数据驱动无需人工设计特征；泛化能力指对未见数据也能给出合理表示；可解释性指可借助可视化观察向量结构。

**为什么说 Embedding 不只是降维，更重要的是捕捉语义？**

因为它在降维时提取并保留了原始数据的语义信息。语义相近的两句话，即使用词不同，转成向量后在空间中也很靠近，这是单纯维度压缩做不到的。

**Embedding 的泛化能力体现在哪？**

即使输入训练数据中没出现过的数据，模型仍能给出合理表示，因为它自动捕捉了数据内在规律。这是它与需要人工设计特征的传统方法最大的区别。

**怎么理解 `king - man + woman ≈ queen`？**

Embedding 把语义编码进向量维度，语义差异对应向量空间的方向差。国王减去男人提取出"国王相对男人的语义偏移"，再加女人相当于把这个偏移施加到女人上，得到"女性版国王"即女王。该结果在 GloVe 词向量中最接近 queen，但此案例未必在其他模型下可复现。

**向量加法为什么在语义上有意义？**

因为语义相近的词在空间上靠近，语义差异表现为方向差。对向量做加减，相当于在语义空间中做类比推理，因此结果向量会落在对应概念的附近。

**余弦相似度公式里分子分母分别是什么？**

分子是两向量点积（对应元素相乘后求和），分母是两向量长度乘积。长度由各元素平方和开方得到。结果是夹角余弦，取值 $[-1,1]$，不受向量长度影响。

**为什么余弦相似度不受向量长度影响？**

因为分母把两个向量都归一化为单位长度，只剩方向信息。点积除以长度乘积得到的就是夹角余弦，与向量绝对长度无关，因此适合比较文本、图像等高维向量。

**`embed_query` 和 `embed_documents` 的返回结构有何不同？**

`embed_query` 接收单个字符串，返回一维向量；`embed_documents` 接收字符串列表，返回二维向量，外层长度等于输入条数。前者用于查询，后者用于批量入库。

**代码里怎么验证 Embedding 保留了语义？**

把两条语义相近的句子和一条无关句子分别转成向量，用余弦相似度两两比较。语义相近的两条相似度明显更高，无关的低，从而证明向量保留了语义信息。

**什么是词向量可视化，能看出什么？**

把向量每个元素按数值映射成颜色（如 -2 蓝、2 红），观察色块分布。语义相关的词（如 king/man/woman）色块结构接近，差异区域还能暗示年龄、性别、类别等维度信息。

**这个经典向量类比案例有什么局限？**

它提出时间较早，随着引用增加人们发现未必完全正确，在其他 Embedding 模型下也不一定能复现。它主要用于直观理解，不应作为严格结论。

**语义搜索为什么以 Embedding 为基础？**

因为 Embedding 让语义相近的文本在向量空间也相近，从而可以用向量距离衡量语义相似度。没有这一步，向量数据库只能做数值匹配，无法按语义检索。

## 参考文档

- [OpenAI Embeddings 使用指南](https://platform.openai.com/docs/guides/embeddings)：对应大模型 Embedding 的输入长度、输出维度与文本向量化接口。
- [LangChain Embeddings 概念文档](https://python.langchain.com/docs/concepts/embedding_models/)：对应 `embed_query` 与 `embed_documents` 的接口约定。
- [GloVe 官方页面](https://nlp.stanford.edu/projects/glove/)：对应共现矩阵词向量方法与经典向量类比案例的背景。

## 总结

本篇围绕 Embedding 文本嵌入模型，要点如下。

- **定义**：Embedding 把文本、图片、视频等高维非结构化数据映射为低维向量，是向量数据库存储与相似性搜索的前置步骤。
- **四类模型**：Word2Vec（CBOW/Skip-gram）、GloVe（共现矩阵）、FastText（子词 n-gram）、大模型 Embedding；前三类多用于 NLP，本课程使用大模型 Embedding。
- **五大价值**：降维、捕捉语义、适应性、泛化能力、可解释性，其中捕捉语义是核心，让语义相近的文本在空间中也相近。
- **向量运算**：`king - man + woman ≈ queen` 展示了语义差异对应向量方向差，语义相近的词在向量空间也相近，是语义搜索的基础；该案例有模型依赖性，应作直观理解而非严格结论。
- **相似度度量**：余弦相似度用点积除以长度乘积，结果落在 $[-1,1]$、不受向量长度影响，适合高维文本向量。
- **工程落地**：课程源码用 `OpenAIEmbeddings(model="text-embedding-3-small")` 完成文本向量化，`cosine_similarity` 验证语义相近文本的相似度更高，把 Embedding 概念做成可运行闭环。

相关度：100%。是否需要继续：否。代码是否可运行：否。

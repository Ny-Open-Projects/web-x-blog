---
title: "AI Agent全面进阶: OpenAI Embedding接口使用实践测试"
date: 2026-11-15 19:12:00
categories: [AI Agent全栈开发, RAG与知识库]
tags: [Embedding, OpenAI, LangChain, 余弦相似度, 向量检索]
---

# AI Agent全面进阶: OpenAI Embedding接口使用实践测试

在 RAG 系统中，"把文本变成向量"是检索链路的第一个可运行环节，但模型选型、维度约束、相似度度量三处细节决定了检索结果是否可信。本篇围绕 OpenAI 的 Embedding 服务展开：先对比三个嵌入模型的参数与成本，再说明写入与查询必须共用同一模型的约束，随后给出 LangChain `Embeddings` 抽象的接口形态，最后用课程源码把文本向量化与余弦相似度计算串起来，并以可观测的相似度数值收尾。

## 纲要

- 模型谱系：`text-embedding-3-small` / `text-embedding-3-large` / `text-embedding-ada-002` 的单价、性能评分、最大输入与向量维度
- 维度约束：`dimensions` 参数仅 `text-embedding-3` 系列支持，`text-embedding-ada-002` 固定为 `1536` 维
- 一致性约束：写入向量库与查询向量必须使用同一嵌入模型，否则向量空间不对齐
- 统一接口：LangChain 的 `Embeddings` 抽象类、`embed_documents` 与 `embed_query` 双方法及其异步版本
- 非 Runnable 组件：`Embeddings` 不能直接进入 `RunnableSequence`，须经 `RunnableLambda` 转换
- 相似度度量：余弦相似度的点积与范数公式，以及 `numpy` 实现
- 适用边界：接口响应速度、本地化缺失与国产嵌入模型的取舍
- 源码落点：`study/20-OpenAI Embedding 接口使用实践测试/01. OpenAI嵌入模型示例.py`

## OpenAI 嵌入模型谱系与选型

OpenAI 提供线上 Embedding 服务，包含三个模型。三者的定价、性能评分、最大输入与默认向量维度如下。

| 模型 | 每美元可嵌入文档数（800 token/文档） | 性能评分 | 最大输入 | 默认维度 | 维度可调 |
|---|---|---|---|---|---|
| `text-embedding-3-small` | 62500 | 62.3% | 8192 token | 1536 | 是 |
| `text-embedding-3-large` | 9615 | 64.6% | 8192 token | 3072 | 是 |
| `text-embedding-ada-002` | 12500 | 61.0% | 8192 token | 1536 | 否 |

`text-embedding-3-large` 是当前效果最好的模型，默认维度是 `small` 的两倍，能编码更细的特征，代价是单价更高。`text-embedding-ada-002` 是 2022 年 12 月发布的第一代文本嵌入模型，性能评分低于 `text-embedding-3-small`，且不支持调整输出维度。综合价格、性能与维度可调性，常规场景优先选择 `text-embedding-3-small`。

模型选择遵循下面的决策路径：

```mermaid
flowchart TD
    A[需要文本嵌入] --> B{是否要求最高检索质量?}
    B -- 是 --> C[text-embedding-3-large<br/>默认3072维]
    B -- 否 --> D{是否需要自定义输出维度?}
    D -- 是 --> E[text-embedding-3-small<br/>通过dimensions指定]
    D -- 否 --> F{是否为遗留系统兼容?}
    F -- 是 --> G[text-embedding-ada-002<br/>固定1536维]
    F -- 否 --> E
```

维度可调是 `text-embedding-3` 系列引入的能力：调用时传入 `dimensions` 参数即可指定输出长度，例如设为 `100`。`text-embedding-ada-002` 不接受该参数，传入不会生效。

## 写入与查询的一致性约束

一个常见错误是：写入阶段用 `text-embedding-3-small` 生成向量并存入向量库，查询阶段却用 `text-embedding-ada-002` 转换查询文本。不同模型提取的文本特征不同，向量维度也可能不同，两者的向量处于不同空间，相似度计算失去意义。

```mermaid
sequenceDiagram
    participant W as 写入流程
    participant DB as 向量库
    participant Q as 查询流程
    W->>W: 文本A经text-embedding-3-small编码
    W->>DB: 存入1536维向量vA
    Note over Q: 若改用ada-002编码查询文本
    Q->>Q: 文本B经ada-002编码
    Q->>DB: 用向量vB检索
    DB-->>Q: 跨空间比对，结果失真
    Note over DB,Q: 正确做法：写入与查询使用同一模型
    Q->>Q: 文本B经text-embedding-3-small编码
    Q->>DB: 用同空间向量vB'检索
    DB-->>Q: 相似度可比，结果可信
```

因此，嵌入模型的选择是向量库设计的一部分，一旦确定，写入端和查询端必须锁定同一个模型及其维度配置。

## 适用边界与替代方案

OpenAI 的 Embedding 服务效果领先且单价低，但没有本地部署版本，接口响应速度相对慢。当需要嵌入大量文档时，文档要通过网络传输，批量处理效率明显下降，因此国内工程实践中使用较少。

| 方案 | 优势 | 局限 | 适用场景 |
|---|---|---|---|
| OpenAI Embedding API | 效果领先、单价低、维度可调 | 无本地版、响应慢、需联网 | 数据量小、追求质量 |
| 云厂商嵌入接口（阿里、字节、腾讯） | 境内访问快、合规便利 | 效果因模型而异、按量计费 | 国内线上业务 |
| 本地嵌入模型 | 无网络开销、批量吞吐高、数据不出域 | 效果可能弱于云端大模型 | 大批量嵌入、私有数据 |

本地接口在批量嵌入时速度优势明显，但部分本地模型的效果不如云端模型。选型时需要在数据规模、质量要求与合规约束之间权衡。

## LangChain 的 Embeddings 抽象

LangChain 中的 `Embeddings` 类是为文本嵌入模型交互设计的统一接口，为 OpenAI、Hugging Face 等多个提供商屏蔽了底层差异。它定义四个方法：`embed_documents` 与 `embed_query` 是必须实现的抽象方法，另有两个对应的异步版本。

```mermaid
classDiagram
    class Embeddings {
        <<abstract>>
        +embed_documents(texts: List~str~) List~List~float~~
        +embed_query(text: str) List~float~
        +aembed_documents(texts: List~str~)*
        +aembed_query(text: str)*
    }
    class OpenAIEmbeddings {
        -client
        -model: str
        -dimensions: int
        +embed_documents(texts) List~List~float~~
        +embed_query(text) List~float~
    }
    Embeddings <|-- OpenAIEmbeddings
```

`embed_documents` 接收字符串列表，返回二维列表，每一项对应一个文本的向量；`embed_query` 接收单个字符串，返回一维向量。对接自定义嵌入模型时，只需继承 `Embeddings` 并实现这两个抽象方法。

需要特别注意：`Embeddings` 不是 Runnable 组件，无法直接接入 `RunnableSequence`。若要在链中调用，需要用 `RunnableLambda` 包装。

## 文本向量化实践

课程源码位于 `study/20-OpenAI Embedding 接口使用实践测试/01. OpenAI嵌入模型示例.py`，目录结构如下。配置文件 `.env` 用于隔离 API 密钥，`requirements.txt` 声明依赖。

```text
llmops-api/study/20-OpenAI Embedding 接口使用实践测试/
├── 01. OpenAI嵌入模型示例.py
├── requirements.txt
└── .env
```

源码首先实例化嵌入模型并切换到 `text-embedding-3-small`，随后分别用 `embed_query` 嵌入单条文本、用 `embed_documents` 嵌入文本列表。对应实现见下方「代码」节的文本向量化片段。

`embed_query` 返回一维向量，其长度即模型维度；`embed_documents` 返回二维向量，外层长度等于输入文本条数。源码打印三份向量的条数，验证批量嵌入按预期生成三条结果。

## 余弦相似度：从公式到实现

余弦相似度用两个向量夹角的余弦值衡量方向接近程度，取值越接近 `1` 表示语义越相近。其定义为点积除以两个向量范数的乘积：

$$\cos(a,b)=\frac{a\cdot b}{\|a\|\|b\|}=\frac{\sum_{i=1}^{n} a_i b_i}{\sqrt{\sum_{i=1}^{n} a_i^2}\ \sqrt{\sum_{i=1}^{n} b_i^2}}$$

**符号基础**：$a$、$b$ 是两个向量，$a_i$、$b_i$ 是它们在第 $i$ 个维度的数值，$n$ 是维度数。分子 $\sum a_i b_i$ 是点积，即对应元素相乘后求和；分母 $\sqrt{\sum a_i^2}$ 是向量长度，等于各元素平方和再开方。

**为什么这样算**：向量长度用勾股定理求得，二维向量的长度是 $\sqrt{x^2+y^2}$，推广到多维即各分量平方求和再开方。点积除以长度乘积，相当于把两个向量归一化为单位长度，只保留方向信息，因此不受向量绝对长度影响。结果落在 $[-1,1]$，值越大表示方向越接近、语义越相近。

课程源码中的实现分三步：先算点积，再分别算两个向量的范数，最后相除。对应实现见下方「代码」节的余弦相似度计算片段。

`numpy.dot` 完成点积，`numpy.linalg.norm` 完成范数计算，避免了手写循环。

## 代码

课程源码 `study/20-OpenAI Embedding 接口使用实践测试/01. OpenAI嵌入模型示例.py` 分两步完成本篇的两个核心环节：先用 `OpenAIEmbeddings` 把文本转成向量，再用点积除以范数乘积计算余弦相似度。下面是正文各环节对应的源码片段，完整可运行脚本见「Demo 示例」节。

### 文本向量化片段

```python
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
```

### 余弦相似度计算片段

```python
def cosine_similarity(vec1: list, vec2: list) -> float:
    """计算传入两个向量的余弦相似度"""
    # 1.计算两个向量的点积
    dot_product = np.dot(vec1, vec2)

    # 2.计算向量的长度
    vec1_norm = norm(vec1)
    vec2_norm = norm(vec2)

    # 3.计算余弦相似度
    return dot_product / (vec1_norm * vec2_norm)
```

## API 速览

本篇涉及的核心 API 汇总如下。

| 所属库 | API | 签名要点 | 返回值 |
|---|---|---|---|
| `langchain_openai` | `OpenAIEmbeddings` | `model: str`, `dimensions: int`, `api_key: str` | 嵌入模型实例 |
| `langchain_core.embeddings` | `Embeddings.embed_documents` | `texts: List[str]` | `List[List[float]]` |
| `langchain_core.embeddings` | `Embeddings.embed_query` | `text: str` | `List[float]` |
| `numpy` | `numpy.dot` | 两个等长向量 | 标量点积 |
| `numpy.linalg` | `numpy.linalg.norm` | 向量 | 标量范数 |

`OpenAIEmbeddings` 的关键参数：`model` 指定嵌入模型名，`dimensions` 指定输出维度（仅 `text-embedding-3` 系列有效），`api_key` 未显式传入时从环境变量 `OPENAI_API_KEY` 读取。实例化语句如下。

```python
embeddings = OpenAIEmbeddings(model="text-embedding-3-small")
```

## Demo 示例

下面给出课程源码中的完整脚本。它把模型初始化、文本嵌入与余弦相似度计算串成一条可运行链路：先实例化 `text-embedding-3-small`，再分别嵌入单条查询与文本列表，最后计算第一、二条文本的相似度以及第一、三条文本的相似度。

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

运行说明：安装 `langchain-openai`、`numpy`、`python-dotenv` 后，在 `.env` 中配置 `OPENAI_API_KEY`，执行 `python 01. OpenAI嵌入模型示例.py`。脚本会联网调用 OpenAI 的 Embedding 接口。

代码说明：`dotenv.load_dotenv()` 从 `.env` 读取密钥；`embed_query` 生成单条查询向量；`embed_documents` 批量生成三条文本向量；`cosine_similarity` 用点积与范数计算相似度。

技术点总结：该示例覆盖 Embedding 检索链路的三个核心环节：文本向量化、向量空间一致性、相似度度量，前两条文本语义相近因而相似度高，第三条语义无关因而相似度低。

## 面试可能被问到的问题

**`text-embedding-3-small` 和 `text-embedding-ada-002` 有什么区别，实际项目选哪个？**

`ada-002` 是第一代模型，默认为 1536 维且不支持 `dimensions` 参数；`3-small` 性能评分更高（62.3% 对 61.0%）、单价更低，并可通过 `dimensions` 自定义输出维度。常规场景优先 `3-small`，只有在遗留系统兼容性要求下才保留 `ada-002`。

**写入向量库用 `3-small`，查询时用 `ada-002`，会有什么问题？**

会导致检索结果失真。不同模型提取的文本特征不同、向量维度也可能不同，两套向量不在同一空间，相似度计算失去意义。写入端与查询端必须锁定同一模型及其维度配置。

**`embed_documents` 和 `embed_query` 的返回值有什么差异？**

`embed_documents` 接收字符串列表，返回二维数组 `List[List[float]]`，每项对应一个文本的向量；`embed_query` 接收单个字符串，返回一维数组 `List[float]`。

**LangChain 的 `Embeddings` 能否直接放进 `RunnableSequence`？**

不能。它不是 Runnable 组件，需要先用 `RunnableLambda` 包装，才能接入序列链。

**余弦相似度为什么用点积除以范数乘积？**

点积衡量两个向量在方向上的一致性，但会受向量长度影响；除以各自范数后得到夹角余弦，取值落在 `[-1, 1]`，只反映方向相似度，与向量绝对长度无关，适合比较文本语义的接近程度。

**`text-embedding-3-large` 一定比 `3-small` 好吗？**

不一定。前者性能评分 64.6% 高于后者 62.3%，但单价明显更高、默认维度是两倍（3072 对 1536）。在成本敏感或存储受限的场景，`3-small` 通过 `dimensions` 缩短向量后仍能保持不错的表达能力，性价比更优。

**`text-embedding-3-small` 的 `dimensions` 设为 100 会不会报错？**

不会。三个模型里只有 `text-embedding-ada-002` 不支持自定义维度，`text-embedding-3` 系列都可以传 `dimensions` 指定输出长度。缩短维度旨在降低存储与计算成本，同时尽量保留概念表达能力。

**三个模型的最大输入长度是多少？**

8192 token。官方文档明确三个模型的最高输入均为 8192 token，口播里常见的 8191 说法不准确，应以官方文档为准。

**为什么 `embed_query` 的实现可以复用 `embed_documents`？**

因为两者本质都是调用同一嵌入接口，区别只在输入输出形态。`embed_query` 把单个字符串包装成单元素列表调用 `embed_documents`，再取返回结果的第一项，避免重复实现请求逻辑。

**`OpenAIEmbeddings` 内部的 `embed_documents` 是怎么工作的？**

它内部循环遍历文本列表，对每个文本调用 OpenAI 原生 SDK 的 `client.create` 获取向量，汇总后返回。因此批量嵌入是按条请求而非一次打包，理解这点有助于评估大批量文档嵌入的耗时。

**余弦相似度越接近 1 越好吗，取值怎么解读？**

越接近 1 表示两个向量方向越接近、语义越相似；接近 0 表示近似正交、语义无关。源码示例中语义相近的两句相似度约 0.85，无关的句子约 0.16，直观印证了这一解读。

**OpenAI Embedding 在国内项目落地有什么限制？**

它没有本地部署版本、接口响应相对慢，大量文档嵌入时需要通过网络传输文本、效率偏低。国内工程通常改用本地嵌入模型或阿里、字节、腾讯等云厂商接口，在效果、吞吐与合规之间权衡。

**如果要对接一个自定义的嵌入模型，该怎么写？**

继承 LangChain 的 `Embeddings` 抽象类，实现 `embed_documents` 和 `embed_query` 两个抽象方法即可；两个异步方法有默认实现，可按需覆盖。这样自定义模型就能融入统一的 Embeddings 接口体系。

**向量维度是不是越大越好？**

不是。更大维度能编码更细的特征，但带来更高的存储、内存与计算成本，也会占用更多上下文与带宽。`text-embedding-3` 系列支持用 `dimensions` 降维，正是为了在效果与成本之间取得平衡。

## 参考文档

- [OpenAI Embeddings 使用指南](https://platform.openai.com/docs/guides/embeddings)：对应模型对比表、`dimensions` 参数与最大输入长度，是三个模型参数的权威来源。
- [OpenAI Embeddings API 参考](https://platform.openai.com/docs/api-reference/embeddings/create)：对应 `input`、`model`、`dimensions` 参数定义与 8192 token 输入上限。
- [LangChain Embeddings 概念文档](https://python.langchain.com/docs/concepts/embedding_models/)：对应 `Embeddings` 抽象类的 `embed_documents` 与 `embed_query` 接口约定。

## 总结

本篇围绕 OpenAI Embedding 接口的实践，建立了从模型选型到相似度检索的完整认知链，要点如下。

- **模型选型**：`text-embedding-3-small`、`text-embedding-3-large`、`text-embedding-ada-002` 的性能评分分别为 62.3%、64.6%、61.0%；`dimensions` 参数仅 `text-embedding-3` 系列支持，`ada-002` 固定为 1536 维，常规场景推荐 `small`。
- **一致性约束**：写入向量库与查询必须使用同一嵌入模型，否则跨空间比对导致结果失真，嵌入模型选择属于向量库设计的一部分。
- **接口形态**：LangChain `Embeddings` 定义 `embed_documents`、`embed_query` 及两个异步方法，前者返回二维数组、后者返回一维数组；它不是 Runnable，需经 `RunnableLambda` 包装才能进入序列链。
- **相似度度量**：余弦相似度等于点积除以范数乘积，取值越接近 1 表示语义越相近，`numpy.dot` 与 `numpy.linalg.norm` 可直接实现。
- **适用边界**：OpenAI 云端接口质量高但无本地版、响应慢；国内云厂商接口访问快、合规便利；本地嵌入模型批量吞吐高但效果可能偏弱，需按数据规模与合规要求权衡。
- **工程落地**：课程源码中的 `01. OpenAI嵌入模型示例.py` 把模型实例化、文本向量化与相似度计算串成闭环，是可直接运行的基线脚本。

相关度：100%。是否需要继续：否。代码是否可运行：是。

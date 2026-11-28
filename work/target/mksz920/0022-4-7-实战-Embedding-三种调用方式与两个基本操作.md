---
disableNunjucks: true
title: "实战 Embedding：三种调用方式与两个基本操作"
date: 2026-11-22 09:42:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战 Embedding：三种调用方式与两个基本操作

选好 Embedding 模型之后，怎么把它用起来？这一篇走一遍完整实操：先看调用 Embedding 模型的三种主流方式（transformers、sentence-transformers、LangChain），弄清它们之间的关系；再讲两个最常用的基本操作：相似度计算和聚类。文末附一个纯 Python 实现的相似度与 KMeans 聚类演示，本机实测可直接复现。

## 三种调用方式：层层封装，本质相同

先给结论：三种方式的底层都是 Hugging Face 的 `transformers` 库，区别只在封装的厚薄。

```mermaid
flowchart LR
    A[transformers<br>分词器 + 模型] --> B[sentence-transformers<br>封装成 encode 一行调用]
    B --> C[LangChain HuggingFaceEmbeddings<br>再封装成 embed_documents / embed_query]
    A --> C
```

### 方式一：transformers，看见全部细节

Embedding 模型是 Transformer 架构中的编码器（Encoder）部分，所以完全可以用 `transformers` 库加载。这是三种方式中最「透明」的一种，能看清从文本到向量的全过程。以下代码来自课程配套 Notebook（环境依赖 `transformers`、`sentence-transformers`、`torch` 及本地下载的 `gte-large-zh` 模型文件，需 GPU/CPU 推理环境，未在本机验证）：

```python
from transformers import AutoTokenizer, AutoModel
from sentence_transformers.util import cos_sim
import torch.nn.functional as F

input_texts = [
    "中国的首都是哪里",
    "你喜欢去哪里旅游",
    "北京",
    "今天中午吃什么"
]

model_path = './data/llm_app/embedding_models/gte-large-zh/'
tokenizer = AutoTokenizer.from_pretrained(model_path)
model = AutoModel.from_pretrained(model_path, device_map='cpu')

batch_tokens = tokenizer(input_texts,
                         max_length=30,
                         padding=True,
                         truncation=True,
                         return_tensors='pt')

outputs = model(**batch_tokens)
embeddings = outputs.last_hidden_state[:, 0]
```

这段代码信息密度很高，逐块拆解：

- **分词器加载**：`AutoTokenizer.from_pretrained(model_path)` 只需传入模型目录，分词器和模型参数会一起就位。
- **分词（tokenizer 调用）**：模型只认 token，不认字符串。三个关键参数：`max_length` 限制输入长度（超长会被 `truncation` 截断）；`padding=True` 用于批处理时把长短不一的句子补齐到同一长度（补的是 `PAD` 特殊 token）；`return_tensors='pt'` 表示返回 PyTorch 张量。
- **特殊 token 的设计**：查看分词结果会发现，每句话开头多了一个分类 token `[CLS]`，结尾多了句分隔 token `[SEP]`，这是典型的 BERT 架构设计。最短的句子「北京」只有两个字符，补齐后后面跟一串 `PAD`（token ID 为 0），一个 batch 内所有序列长度一致才能做矩阵推理。
- **推理**：`model(**batch_tokens)` 把 token ID 张量喂给模型，相当于调用一次函数。
- **取句向量**：输出里 `last_hidden_state` 是每个 token 各自的向量（4 句 × 10 token × 1024 维），而句子级向量取的是**第一个 token 的向量**，即 `[:, 0]`。因为 `[CLS]` token 在注意力机制里汇总了整句信息，可以代表全句。注意：训练时用什么方案取句向量，推理时就要保持一致。

之后用 `cos_sim` 计算第一句与后三句的余弦相似度，课程实测中「中国的首都是哪里」与「北京」的相似度最高（0.6354），符合「北京是中国首都」的语义预期。

### 方式二：sentence-transformers，一行搞定

`sentence-transformers` 是对 `transformers` 的再封装，专门面向句子级 Embedding，把分词、推理、取句向量全部藏进一个 `encode` 方法：

```python
from sentence_transformers import SentenceTransformer
from sentence_transformers.util import cos_sim

model_path = './data/llm_app/embedding_models/gte-large-zh/'
model = SentenceTransformer(model_path)
embeddings = model.encode(input_texts)   # 形状 (4, 1024)
```

同一个模型、同一批文本，算出来的相似度与方式一完全一致，封装改变的是代码量，不是数学。

### 方式三：LangChain，接入框架规范

在 LangChain 框架里用 Embedding 模型，需要遵循它的接口设计：`HuggingFaceEmbeddings` 类（本质上又是对 sentence-transformers 的封装），文档走 `embed_documents`、查询走 `embed_query`：

```python
from langchain.embeddings import HuggingFaceEmbeddings

model = HuggingFaceEmbeddings(
    model_name=model_path,
    model_kwargs={"device": "cpu"}
)
embeddings = model.embed_documents(input_texts)   # 返回列表，维度 1024
```

输出的向量同样与前面两种方式一致。实际项目里怎么选？追求可控、要细调预处理用 `transformers`；日常任务用 `sentence-transformers` 最省事；项目已经基于 LangChain 构建就用第三种，好处是后续无缝接入向量库和检索链。

## 基本操作一：相似度计算

拿到向量后，衡量两段文本「语义有多近」有两种常用度量。

**余弦相似度**：两个向量夹角的余弦值。先做点积，再除以两个向量各自的模长：

$$\cos(\theta) = \frac{\vec{A} \cdot \vec{B}}{\|\vec{A}\| \, \|\vec{B}\|} = \frac{\sum_{i=1}^{n} A_i B_i}{\sqrt{\sum_{i=1}^{n} A_i^2} \, \sqrt{\sum_{i=1}^{n} B_i^2}}$$

两个完全相同的向量夹角为 0，余弦相似度为 1；越相似值越接近 1。计算前通常先做归一化（比如用 `torch.nn.functional.normalize`），归一化后余弦相似度等价于点积，计算更快。

**欧几里得距离**：两个向量对应元素差值的平方和再开方，即差向量的模长：

$$d = \sqrt{\sum_{i=1}^{n} (A_i - B_i)^2}$$

它与余弦相似度方向相反：两个向量越相似，欧氏距离越接近 0。

## 基本操作二：聚类

语义越相近的文本，Embedding 在向量空间中靠得越近，这句话可以用聚类来验证。课程演示的做法是：准备一组水果词和一组动物词，全部转成 Embedding，再用经典 KMeans 算法聚成两类，检查聚类结果是否与语义分组吻合。

为了让你不装任何第三方库也能验证这个结论，下面给出一个纯 Python 标准库实现：余弦相似度、欧氏距离、KMeans 各自手写（**注意：文中的 4 维 embeddings 是模拟数据**，用于演示算法流程，真实场景中它们来自 `gte-large-zh` 这类模型输出的 1024 维向量）：

```python
# -*- coding: utf-8 -*-
"""Embedding 基本操作的纯 Python 演示（embeddings 为模拟数据，维度缩到 4 维便于展示）。
1) 余弦相似度：dot(A,B) / (|A| * |B|)
2) 欧几里得距离：sqrt(sum((A_i - B_i)^2))
3) KMeans 聚类：把 6 条文本向量聚成 2 类
"""
import math

EMB = {
    "苹果":     [0.90, 0.10, 0.05, 0.02],
    "香蕉":     [0.85, 0.12, 0.03, 0.05],
    "西瓜":     [0.88, 0.08, 0.06, 0.01],
    "小狗":     [0.10, 0.02, 0.87, 0.11],
    "小猫":     [0.12, 0.05, 0.90, 0.08],
    "大象":     [0.08, 0.03, 0.85, 0.14],
}

def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

def norm(a):
    return math.sqrt(dot(a, a))

def cosine(a, b):
    return dot(a, b) / (norm(a) * norm(b))

def euclidean(a, b):
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))

names = list(EMB)
a, b = EMB[names[0]], EMB[names[1]]
print("cosine(苹果, 香蕉) = %.4f" % cosine(a, b))
print("euclidean(苹果, 香蕉) = %.4f" % euclidean(a, b))
print("cosine(苹果, 小狗) = %.4f" % cosine(a, EMB["小狗"]))
print("euclidean(苹果, 小狗) = %.4f" % euclidean(a, EMB["小狗"]))

# --- KMeans, k=2, 固定初始质心保证结果可复现 ---
k = 2
centroids = [list(EMB["苹果"]), list(EMB["小狗"])]  # 模拟数据中的两个种子
labels = {}
for _ in range(10):  # 最多迭代 10 轮
    labels = {}
    for name, vec in EMB.items():
        dists = [euclidean(vec, c) for c in centroids]
        labels[name] = dists.index(min(dists))
    new_cents = []
    for j in range(k):
        members = [EMB[n] for n in names if labels[n] == j]
        new_cents.append([sum(m[d] for m in members) / len(members) for d in range(len(members[0]))])
    if new_cents == centroids:
        break
    centroids = new_cents

print("\n=== KMeans k=2 聚类结果 ===")
for j in range(k):
    group = [n for n in names if labels[n] == j]
    print("cluster %d: %s" % (j, " ".join(group)))
```

代码里 KMeans 的逻辑就是两步循环：先按「离哪个质心近」给每个向量分配类 ID（`labels`），再把每类的均值作为新质心，直到质心不再变化。固定初始质心是为了让结果可复现（课程中用的 `sklearn.KMeans` 默认会随机选种子）。

在 Python 3.7.4 环境下 `python -I emb_ops_47.py` 实测输出（embeddings 为模拟数据，输出为真实运行结果）：

```text
cosine(苹果, 香蕉) = 0.9987
euclidean(苹果, 香蕉) = 0.0648
cosine(苹果, 小狗) = 0.1719
euclidean(苹果, 小狗) = 1.1519

=== KMeans k=2 聚类结果 ===
cluster 0: 苹果 香蕉 西瓜
cluster 1: 小狗 小猫 大象
```

结果与课程的演示完全同构：三种水果聚成一类、三种动物聚成另一类；「苹果-香蕉」的余弦相似度高达 0.9987 而欧氏距离只有 0.0648，「苹果-小狗」则相反。语义相近的文本在向量空间中彼此靠近，这就是 RAG 检索之所以可行的数学基础。

## 小结

- 三种 Embedding 调用方式（transformers / sentence-transformers / LangChain）本质相同，是层层封装的关系；封装越厚代码越短，封装越薄控制越细。
- `transformers` 方式值得认真读一遍：分词、`padding` 补齐、`max_length` 截断、`[CLS]` token 取句向量，这些细节在排查检索质量问题时都用得上。
- 句向量取法要求训练与推理一致；`last_hidden_state[:, 0]` 是 BERT 系模型最常见的取法。
- 两个基本操作：相似度（余弦/欧氏）回答「这两段文本有多近」，聚类回答「哪些文本是一伙的」，两者共同验证了 Embedding 空间的语义结构。
- 依赖 `transformers`、模型文件或 GPU 的完整示例需在相应环境下运行（本机未验证）；纯 stdlib 的算法演示已实测，输出真实可复现。

---
disableNunjucks: true
title: "主流中文 Embedding 模型：GTE 的度量对比学习与 BGE-M3 的「三多」"
date: 2026-11-22 09:38:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 主流中文 Embedding 模型：GTE 的度量对比学习与 BGE-M3 的「三多」

挑中文 Embedding 模型，先要知道货架上的主流货品是怎么造出来的。本课以两个最常见的系列为主线：**阿里巴巴 GTE** 和 **智源研究院 BGE（最新代表 BGE-M3）**，讲清它们与原生 BERT 的差别：度量学习、对比学习两套训练方法，以及 M3 的「三多」能力（多语言、多功能、多粒度）。看完你就明白中文检索榜单上的分数是怎么来的，也为下一课的「怎么挑」做好铺垫。

## 先看榜单：MTEB

挑模型先看基准。**MTEB**（Massive Text Embedding Benchmark）提供了不同 Embedding 任务的多种基准评测数据集，各模型在测试集上跑分后统一排名，形成公开排行榜。课程展示的是**检索（Retrieval）任务的中文榜**，指标为 **nDCG@10**，当时记录的头部排名如下：

| 排名 | 模型 | 模型大小 | 平均分 |
|---|---|---|---|
| 1 | Zhihui_LLM_Embedding | 7869M | 76.74 |
| 2 | xiabu-embedding-v2 | 326M | 76.5 |
| 3 | qwen_large_embedding_ch | 326M | 76.36 |
| 4 | gte-Qwen-7B-instruct | 7613M | 76.03 |

榜单里除了 BERT 架构的 Embedding 模型，也出现了很多**基于大语言模型的 Embedding 模型**（榜首 7.8GB 的模型就是 LLM 底座）。不过本课聚焦应用中最常见的两个系列，都是 BERT 架构的改进版本：GTE 与 BGE。

## GTE：度量学习 + 对比学习

**GTE**（General Text Embeddings，通用文本向量模型）由阿里巴巴提出。与原始 BERT 相比，它在预训练能力之上加入了两套面向检索的训练过程。

**度量学习**解决「句子向量怎么来、怎么比」。流程：相关句子 A 和 B 同时输入 BERT → 编码器为每个 token 生成向量 → 对所有 token 向量求均值（**pooling 操作**）得到句子级 embedding → 计算两个句子向量的余弦相似度。训练目标：**相关句子的余弦相似度尽可能接近 1，不相关尽可能接近 0**。

**训练数据是天然的高质量配对**：新闻领域用「摘要 + 正文」配对，代码领域用「注释 + 对应代码」配对。这类数据质量高，而数据质量正是模型性能好坏的关键因素。

**对比学习**则在有标签的数据上微调，核心是构造**三元组 Q、A、I**：Q 与 A 相关，Q 与 I 不相关；目标是让 Q 与 A 的 embedding 距离尽可能小、Q 与 I 的距离尽可能大，这恰好呼应了 Embedding 的最初定义（相似的近、不相似的远）。GTE 的完整训练分两阶段：**无监督对比预训练 → 监督对比微调**。

用一段纯标准库代码把这两个机制跑出来（模拟声明：真实训练是神经网络梯度下降，这里用几何更新模拟对比学习「拉近正例、推远负例」的目标；mean pooling 部分照实计算）：

```python
# contrastive_toy.py —— 对比学习三元组机制玩具（纯标准库，模拟）
import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")


def mean_pool(token_vecs):
    """GTE 的 pooling 操作：句子中所有 token 向量求均值 = 句子向量。"""
    n = len(token_vecs)
    return [sum(v[d] for v in token_vecs) / n for d in range(len(token_vecs[0]))]


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(x * x for x in b) ** 0.5
    return dot / (na * nb) if na and nb else 0.0


TOKENS_A = [[0.9, 0.1, 0.0], [0.8, 0.2, 0.1], [0.7, 0.3, 0.0]]  # 句A的token向量
TOKENS_B = [[0.85, 0.15, 0.10], [0.70, 0.25, 0.15], [0.75, 0.30, 0.10]]  # 句B（与A相近）


def train_triplet(q, a, i_, epochs=5, lr=0.5):
    print("初始相似度：cos(Q,A+)=%.4f  cos(Q,I-)=%.4f" % (cosine(q, a), cosine(q, i_)))
    for step in range(1, epochs + 1):
        a = [x + lr * (y - x) for x, y in zip(a, q)]   # 正例：向 Q 拉近
        i_ = [x - lr * (y - x) for x, y in zip(i_, q)]  # 负例：向 Q 推远
        print("第%d轮：cos(Q,A+)=%.4f  cos(Q,I-)=%.4f"
              % (step, cosine(q, a), cosine(q, i_)))
    return a, i_


if __name__ == "__main__":
    a_vec = mean_pool(TOKENS_A)
    b_vec = mean_pool(TOKENS_B)
    print("mean pooling：句A向量=%s，句B向量=%s，两者 cos=%.4f"
          % ([round(x, 3) for x in a_vec], [round(x, 3) for x in b_vec],
             cosine(a_vec, b_vec)))
    print("-" * 56)
    Q = [0.8, 0.2, 0.1]      # 锚（查询）
    A_POS = [0.3, 0.8, 0.4]   # 正例：与 Q 相关
    I_NEG = [0.7, 0.3, 0.2]   # 负例：与 Q 不相关（初始却很接近，需要推开）
    train_triplet(Q, A_POS, I_NEG)
```

本机 `python -I contrastive_toy.py` 的真实运行结果：

```text
mean pooling：句A向量=[0.8, 0.2, 0.033]，句B向量=[0.767, 0.233, 0.117]，两者 cos=0.9933
------------------------------------------------------------
初始相似度：cos(Q,A+)=0.5615  cos(Q,I-)=0.9785
第1轮：cos(Q,A+)=0.8673  cos(Q,I-)=0.9499
第2轮：cos(Q,A+)=0.9682  cos(Q,I-)=0.8852
第3轮：cos(Q,A+)=0.9925  cos(Q,I-)=0.7531
第4轮：cos(Q,A+)=0.9982  cos(Q,I-)=0.5389
第5轮：cos(Q,A+)=0.9996  cos(Q,I-)=0.2899
```

上半段演示 pooling：token 向量求均值得到句子向量，相近句子余弦相似度 0.9933。下半段是对比学习的动态：正例 A+ 被逐步拉近（0.5615 → 0.9996），初始「长得像但不相关」的负例 I− 被逐步推远（0.9785 → 0.2899）。对比学习逼着模型学会的不是「像不像」，而是「相关不相关」，这正是它能超越字面相似的原因。

## BGE-M3：多语言、多功能、多粒度

**BGE 系列**由智源人工智能研究院（BAAI）提出，较新的代表是 **BGE-M3**，综合了三大能力，是当前比较强的 Embedding 模型：

```mermaid
mindmap
  root((BGE-M3 三多))
    多语言 Multi-Lingual
      支持 100+ 种语言
      跨语言检索
    多功能 Multi-Functionality
      稠密检索 Dense
      稀疏检索 Sparse
      多向量检索 Multi-Vec
    多粒度 Multi-Granularity
      句子级
      段落级
      文档级 8192 以内
```

M3 的训练思路与 GTE 类似（度量学习 + 对比学习），但有两个关键差异。**差异一：底座**，度量学习中的 BERT 换成了它的变种 **RoBERTa**。**差异二：相似度计算是多维度的**：三种检索同时进行：

- **稠密检索（Dense）**：与 GTE 一致，所有 token 输出向量取均值，代表句子整体语义，从**全局**角度算相似度；
- **稀疏检索（Sparse）**：最基本的文本字符匹配，负责字面层面的命中；
- **多向量检索（Multi-Vec）**：把所有 token 分别映射到多维向量，逐 token 计算相似度，从**局部、更细粒度**捕捉语义。

一句话总结 M3：**一个从总体到局部、从语义到文本匹配的混合检索模型**。训练规模上，预训练阶段使用了 1.2 亿条多语言无监督数据，微调阶段使用带标签数据（英文、中文、多语言）与合成数据（长文本）。

## 对选型的两点启示

1. **训练方法决定适用面**：GTE 式的单一稠密向量简单高效，适合大多数语义检索场景；BGE-M3 的混合检索在长文档、多语言、关键词敏感的混合场景更有优势，多花的能力不是白给的；
2. **数据质量是第一生产力**：两个系列的共同经验都是「高质量配对数据 + 对比学习」，这也是企业自研 Embedding 微调时最该投入的方向：与其换模型，不如先整理好自己的「摘要-正文、问题-答案」配对数据。

## 小结与关键结论

- MTEB 是 Embedding 的标准基准（检索任务常用 nDCG@10 评估），榜单上 BERT 架构与 LLM 底座模型并存；
- GTE = BERT + 度量学习（mean pooling 得句子向量，余弦相似度逼近 1/0）+ 对比学习（三元组拉正推负），两阶段：无监督对比预训练 → 监督对比微调；
- 高质量配对数据（新闻摘要-正文、代码注释-代码）是模型性能的关键；
- BGE-M3「三多」：100+ 多语言、稠密/稀疏/多向量三种检索、句/段/文档（≤8192）多粒度；底座为 BERT 变种 RoBERTa，预训练用 1.2 亿条多语言无监督数据；
- M3 = 从总体到局部、从语义到文本匹配的混合检索模型；
- 下一课讨论「Embedding 排行榜靠谱不靠谱，如何选择」。

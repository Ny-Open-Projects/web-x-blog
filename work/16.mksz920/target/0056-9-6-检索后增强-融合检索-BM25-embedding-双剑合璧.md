---
disableNunjucks: true
title: "检索后增强：融合检索，BM25 + embedding 双剑合璧"
date: 2026-11-22 10:50:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 检索后增强：融合检索，BM25 + embedding 双剑合璧

查询增强和多索引增强都是检索前的功夫，接下来进入检索后增强（Post-Retrieval）的第一站：**融合检索**（又称混合检索，Hybrid Search），让稀疏检索和稠密检索同时上，再把两路结果融合排序。谚语说得直白：三个臭皮匠顶一个诸葛亮。BM25 懂关键词、embedding 懂语义，两路合起来，检索模块的鲁棒性上一个台阶。

## 为什么融合：两种形态的互补

第 9-3 篇已经把两种形态的优缺点摊开了：稀疏检索（BM25）对**关键词匹配**敏感，精确、可解释，但不懂语义；稠密检索（embedding）对**语义理解**在行，能扛住换词、同义，但压缩有信息丢失风险。在实际效果评估中，把两者混合的融合检索能更好地应对**查询和文档的多样性、复杂性以及不确定性**：用户问法千变万化，有的问题词面精确、有的问题换了个说法，单一形态总有接不住的那类。

融合检索的架构是一条并行流水线：

```mermaid
flowchart LR
    Q["query 用户问题"] --> V["向量索引 稠密检索"]
    Q --> S["稀疏倒排索引 BM25"]
    D[("Documents 文档")] --> S
    V --> T1["Top k 结果"]
    S --> T2["Top k 结果"]
    T1 --> F["Reciprocal Rank Fusion 融合排序"]
    T2 --> F
    F --> N["Top n 上下文"]
    N --> L["LLM 生成答案"]
```

流程四步：给定问题，先做向量化检索得到 top k 文档；再做 BM25 稀疏检索得到 top k 文档；对两路的每个文档**计算融合分数**，按融合分数对这 2k 个文档重新排序；选 top n 作为最终送入大语言模型的上下文。因为融合发生在检索之后，所以它是**检索后的增强策略**。整个过程最关键的一环是：融合分数怎么算？答案是**加权倒数排名**（RRF，Reciprocal Rank Fusion）。

## RRF：加权倒数排名

RRF 的公式非常克制：

```text
RRFscore(d) = Σ_{r∈R} 1 / (k + r(d))
```

两个组成部分各司其职：**r(d)** 是文档 d 在某个检索方法返回结果中的序号（rank），序号越小，代表该方法认为它与问题越相似；**k** 是经验性常数，论文中一般取 **60**，作用是压住分数、不让排名靠前的文档得分过大。公式的思路一目了然：**排名越靠前，倒数越大，分数越高**；对每个检索方法（r 遍历 R）的贡献求和，就得到文档的融合分数。

## 手算课程例子：两路意见分歧怎么办

课程例子构造得很典型：三个文档 A、B、C，**稀疏检索（BM25）的排序是 [A, B, C]**：A 第一、B 第二、C 第三；**稠密检索（embedding）的排序却是 [C, B, A]**：两路意见完全相反。按 RRF 公式（k=60），各自的单路分数：

- 稀疏侧：A = 1/(60+1) = 1/61，B = 1/62，C = 1/63；
- 稠密侧：C = 1/61，B = 1/62，A = 1/63。

融合时对同一文档的分数加权相加，并且**可以对不同检索方法有所侧重**：比如更看重稠密检索的语义结果，就给它 0.7 的权重，稀疏给 0.3。这个例子手算到第三位小数已经是肉眼难辨的差距，交给程序算才踏实。

## 实测：stdlib 复现 RRF 算术

下面的纯标准库程序按课程公式实现 RRF，用课程的排序例子与权重（稀疏 0.3 / 稠密 0.7）计算融合分数，并额外跑一组等权对照（全部为真实算术）：

```python
# -*- coding: utf-8 -*-
"""Reciprocal Rank Fusion (RRF) reproduced with stdlib (Python 3.7).

Formula from the lesson: RRFscore(d) = sum_r 1/(k + r(d)), where r(d) is
d's rank in retriever r's result list and k=60 (lesson's empirical constant).
Ranked lists are the lesson's own example: sparse -> [A,B,C], dense -> [C,B,A].
Weights are the lesson's example: sparse 0.3 / dense 0.7 (dense favored).
All arithmetic below is REAL computation.
"""

K = 60.0


def rrf_score(doc, ranked_lists, weights):
    """sum over retrievers of weight_r / (k + rank_r(doc)); rank starts at 1."""
    total = 0.0
    detail = []
    for (name, ranking), w in zip(ranked_lists, weights):
        if doc in ranking:
            rank = ranking.index(doc) + 1
            contribution = w / (K + rank)
            total += contribution
            detail.append((name, rank, contribution))
    return total, detail


SPARSE = (u"sparse(BM25)", [u"A", u"B", u"C"])
DENSE = (u"dense(embedding)", [u"C", u"B", u"A"])

SCENARIOS = [
    (u"lesson weights: sparse 0.3 / dense 0.7", (0.3, 0.7)),
    (u"equal weights: 0.5 / 0.5", (0.5, 0.5)),
]

if __name__ == u"__main__":
    for name, weights in SCENARIOS:
        print("=== {} ===".format(name))
        scores = {}
        for doc in (u"A", u"B", u"C"):
            s, detail = rrf_score(doc, [SPARSE, DENSE], weights)
            scores[doc] = s
            parts = ", ".join("{}/({:.0f}+{})={:.6f}".format(w, K, r, c)
                              for (nm, r, c), w in zip(detail, weights))
            print("  doc {} : parts [{}] -> fused = {:.6f}".format(doc, parts, s))
        ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
        order = " > ".join("{}({:.6f})".format(d, s) for d, s in ranked)
        print("  fused ranking: {}".format(order))
        print()
```

本机 Python 3.7.4 实测输出：

```text
=== lesson weights: sparse 0.3 / dense 0.7 ===
  doc A : parts [0.3/(60+1)=0.004918, 0.7/(60+3)=0.011111] -> fused = 0.016029
  doc B : parts [0.3/(60+2)=0.004839, 0.7/(60+2)=0.011290] -> fused = 0.016129
  doc C : parts [0.3/(60+3)=0.004762, 0.7/(60+1)=0.011475] -> fused = 0.016237
  fused ranking: C(0.016237) > B(0.016129) > A(0.016029)

=== equal weights: 0.5 / 0.5 ===
  doc A : parts [0.5/(60+1)=0.008197, 0.5/(60+3)=0.007937] -> fused = 0.016133
  doc B : parts [0.5/(60+2)=0.008065, 0.5/(60+2)=0.008065] -> fused = 0.016129
  doc C : parts [0.5/(60+3)=0.007937, 0.5/(60+1)=0.008197] -> fused = 0.016133
  fused ranking: A(0.016133) > C(0.016133) > B(0.016129)
```

这份输出能读出三层信息。**第一，权重决定冠军归属**：按课程的 0.3/0.7 权重（侧重稠密），稠密检索的第一名 C 以 0.016237 夺冠——谁被侧重，谁的排序话语权就大；如果业务上更信任关键词匹配，把权重反过来，A 就会赢。权重是融合检索的业务调节旋钮。**第二，等权时 A 与 C 完全并列**（同为 0.016133），B 微弱落后，并列时随机排序即可，不影响后续取 top n 的正确性。**第三，k=60 的真正威力是「稳定」**：三种排序下三个文档的分数全部挤在 0.0160–0.0162 之间，差距不到 0.2%。大常数 k 把单路排名的极端波动抹平了，一份文档只有在**多路检索中一致靠前**才能稳赢，仅靠单路第一很难拉开差距。这正是 RRF 历久弥新的原因：它不关心两路分数的量纲（BM25 分数和余弦相似度根本不可比），只看排名，天然免疫两路打分体系的差异。顺带一提，融合不限于稀疏加稠密这两路，多路召回加倒数排名加权是通用框架，比如多个不同 embedding 模型的稠密检索结果也能这样融合。

工程上这套融合不必手写：课程项目代码的优化方案里就注明，本地可用 `rank_bm25` 维护一个内存 BM25 索引，配合 Chroma 的向量检索，用 **LangChain 的 `EnsembleRetriever` 做融合，约 10 行代码**（来源：RAG_erag-master 仓库 RAG优化方案.md）。

## 小结

- 融合检索 = BM25 稀疏检索 + embedding 稠密检索并行，再融合排序，同时吸收关键词匹配与语义理解的优点，提高检索模块面对多样、复杂、不确定查询的鲁棒性。
- 流程：两路各取 top k → 每文档计算融合分数 → 重排 2k 个文档 → 取 top n 送 LLM；融合发生在检索后，属于检索后增强。
- 融合分数用加权倒数排名（RRF）：score = Σ 1/(k + rank)，rank 越小分越高，k=60 为经验常数。
- 实测复现课程例子：0.3/0.7 权重下 C(0.0162) > B(0.0161) > A(0.0160)，权重侧重决定冠军；等权时 A 与 C 并列、随机排序即可。
- k=60 的价值是稳定：分数差距被压到千分位，多路一致靠前的文档才稳赢；RRF 只看排名不看分数，天然规避两路打分体系不可比的问题。
- 工程落地：`rank_bm25` + Chroma + LangChain `EnsembleRetriever`，十行代码即可在现有系统上加装融合检索。

---
disableNunjucks: true
title: "融合检索实战：BM25 与 embedding 双路检索器组装"
date: 2026-11-22 11:06:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 融合检索实战：BM25 与 embedding 双路检索器组装

9-6 篇我们手算过融合排序的算术，现在把它装进制度问答模块：先用 jieba 分词加 BM25 搭出稀疏检索器，再把向量集合转成稠密检索器，最后用 EnsembleRetriever 把两路按 0.3/0.7 的权重融合，融合后的文档以 `doc` 类型直通 RAG pipeline 生成答案。四步组装的流水线如下：

```mermaid
flowchart LR
    D[("zhidu_db 知识库")] --> S["BM25Retriever jieba分词 k=3"]
    D --> V["as_retriever 稠密检索器 k=3"]
    S --> E["EnsembleRetriever weights 0.3/0.7"]
    V --> E
    E --> F["融合重排 top-3 文档"]
    F --> P["RAG pipeline context_query_type=doc 直通"]
    P --> L["LLM 生成答案"]
```

## 第一步：jieba 分词 + BM25 稀疏检索器

之前的检索都是基于语义的稠密检索，现在补上基于文字匹配的稀疏检索。需要两个依赖库：**rank_bm25**（BM25 检索的现成实现）和 **jieba**（中文分词），BM25 的词频统计是基于分词后的词进行的，中文必须先分词。

分词函数一行即可（来源：课程视频演示）：

```python
import jieba
from langchain_community.retrievers import BM25Retriever
from langchain.retrievers import EnsembleRetriever

def jieba_preprocessing_func(text: str):
    return list(jieba.cut(text))
```

分词的价值用一个例子就能看清：文本「我要请病假一百天」经 jieba 切分后，「病假」成为一个完整的词组，这种有明确语义的词组在文字匹配时最有意义，所以 **BM25 检索之前，先用 jieba 对文本做分词**是标准前置动作。

创建检索器同样是两行：`BM25Retriever.from_documents(docs, preprocess_func=jieba_preprocessing_func)` 把预处理函数挂上，`bm25_retriever.k = 3` 设定返回条数。课程做了两次检索测试：查询「我要请病假100天」，返回的文档里有病假、请假的规定（其中一个相关文档排序并不靠前，后面正好用融合检索把它提上来）；查询「婚假如何请」，返回结果的前两条都包含婚假信息。

## 第二步：向量集合一键转稠密检索器

稠密检索不需要新代码，LangChain 的向量集合自带转换方法：

```python
embedding_retriever = zhidu_db.as_retriever(search_kwargs={"k": 3})
```

`as_retriever` 把知识库向量集合直接变成检索器，检索条数同样设为 3。至此双路就绪。

## 第三步：EnsembleRetriever 组装融合检索器

融合检索器把两路检索器放进同一个篮子，并按权重分配话语权：

```python
ensemble_retriever = EnsembleRetriever(
    retrievers=[bm25_retriever, embedding_retriever],
    weights=[0.3, 0.7]
)
```

权重 [0.3, 0.7] 表示**更看重稠密的语义检索**：这两个数字就是 9-6 篇 RRF 公式里每个检索方法的总体权重，EnsembleRetriever 内部完成融合分数的计算与排序。如果业务更依赖精确术语的命中，就把权重反过来偏向稀疏；拿不准时先设等权，再按效果逐步调。实测：查询「公司丧假有什么规定？」，融合重排后的前三条文档与问题高度相关，包含丧假天数、计算方式和相关法规的详细规定。

## 第四步：融合文档直通 pipeline

融合检索后的文档可以直接送入改进版 pipeline（9-12 篇）：`context_query_type` 设为 **doc**：跳过检索环节，直接使用检索后的文档生成答案。课程实测的结论是：**给定正确的上下文信息，大语言模型的生成还是比较可靠的**：融合检索保证了「正确的上下文」这一前提。

## 实测：RRF 融合的两路组装复现

EnsembleRetriever 需要真实模型环境（embedding 由 BGE-M3 产出），本机不具备，但组装与融合的算术可以完整验证。下面的程序复现课程工作流：稀疏路为真实 BM25（分词声明：课程用 jieba 词级分词，本机无分词器，用字符二元组替代），稠密路为模拟的 embedding 排序（已声明），融合用 9-6 篇同款 RRF 算术：

```python
# -*- coding: utf-8 -*-
"""EnsembleRetriever (BM25 + dense) reproduced with stdlib (Python 3.7).

Lesson workflow: sparse BM25 ranking + dense embedding ranking, fused by
RRF with weights [0.3 sparse / 0.7 dense]. Here:
- sparse ranking: REAL BM25 over the policy chunks (char-bigram tokens;
  declared - the lesson uses jieba word segmentation, no segmenter here).
- dense ranking: SIMULATED embedding order (declared) - a real run uses
  the BGE-M3 embedding function via zhidu_db.as_retriever().
- fusion: REAL RRF arithmetic (same formula as lesson 9-6).
Shows how fusion merges two channels before handing docs to the pipeline
with context_query_type='doc'.
"""
import math

K_RRF = 60.0
K = 1.5
B = 0.75

CHUNKS = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
    u"病假工资：病假期间工资按当地最低工资标准的80%发放，不同地区标准不同。",
    u"考勤管理：工作日实行打卡制度，每日打卡两次。",
]
QUERY = u"我要请病假100天"
DENSE_ORDER = [2, 0, 3, 1]  # SIMULATED embedding ranking (chunk indices)
WEIGHTS = (0.3, 0.7)


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_scores(query, chunks):
    docs = [bigrams(c) for c in chunks]
    N = len(docs)
    lengths = [len(d) for d in docs]
    mean_len = sum(lengths) / float(N)
    df_map = {}
    for d in docs:
        for t in set(d):
            df_map[t] = df_map.get(t, 0) + 1
    qt = set(bigrams(query))
    out = []
    for i, d in enumerate(docs):
        s = 0.0
        for t in qt:
            tf = d.count(t)
            if tf == 0:
                continue
            df = df_map[t]
            idf = math.log(1 + (N - df + 0.5) / (df + 0.5))
            norm = K * (1 - B + B * lengths[i] / mean_len)
            s += (tf * (K + 1)) / (tf + norm) * idf
        out.append((s, i))
    out.sort(key=lambda p: p[0], reverse=True)
    return out


def rrf(rankings, weights):
    """rankings: list of chunk-index lists (best first). Returns fused list."""
    scores = {}
    for ranking, w in zip(rankings, weights):
        for pos, idx in enumerate(ranking, 1):
            scores[idx] = scores.get(idx, 0.0) + w / (K_RRF + pos)
    return sorted(scores.items(), key=lambda p: p[1], reverse=True)


if __name__ == u"__main__":
    sparse = bm25_scores(QUERY, CHUNKS)
    sparse_order = [i for _, i in sparse]
    print("query: '{}'".format(QUERY))
    print("=== BM25-only ranking (sparse) ===")
    for rank, (s, i) in enumerate(sparse, 1):
        print("  #{:<2} score={:.4f} c{} {}".format(rank, s, i + 1, CHUNKS[i][:26]))
    print()
    print("=== dense ranking (SIMULATED embedding order) ===")
    for rank, i in enumerate(DENSE_ORDER, 1):
        print("  #{:<2} c{} {}".format(rank, i + 1, CHUNKS[i][:26]))
    print()
    fused = rrf([sparse_order, DENSE_ORDER], WEIGHTS)
    print("=== fused top-3 (RRF, weights 0.3/0.7) ===")
    for rank, (i, s) in enumerate(fused[:3], 1):
        print("  #{:<2} rrf={:.6f} c{} {}".format(rank, s, i + 1, CHUNKS[i][:26]))
    print()
    sparse_scores = {i: s for s, i in sparse}
    for i, s in fused[:3]:
        print("  c{} sparse={:.4f} | fused={:.6f}".format(i + 1, sparse_scores.get(i, 0.0), s))
    rescued = [i for i, _ in fused[:3] if sparse_scores.get(i, 0.0) == 0.0]
    print("rescued by dense channel (BM25 score 0): {}".format(
        ["c{}".format(i + 1) for i in rescued] or "none"))
    print("next step: pass fused docs to pipeline with context_query_type='doc'")
```

本机 Python 3.7.4 实测输出：

```text
query: '我要请病假100天'
=== BM25-only ranking (sparse) ===
  #1  score=0.9561 c3 病假工资：病假期间工资按当地最低工资标准的80%发放
  #2  score=0.6513 c1 员工手册：年假五天，病假需要医院证明，旷工以零点五天
  #3  score=0.0000 c2 差旅标准：高铁二等座实报实销，住宿限额一线城市五百元
  #4  score=0.0000 c4 考勤管理：工作日实行打卡制度，每日打卡两次。

=== dense ranking (SIMULATED embedding order) ===
  #1  c3 病假工资：病假期间工资按当地最低工资标准的80%发放
  #2  c1 员工手册：年假五天，病假需要医院证明，旷工以零点五天
  #3  c4 考勤管理：工作日实行打卡制度，每日打卡两次。
  #4  c2 差旅标准：高铁二等座实报实销，住宿限额一线城市五百元

=== fused top-3 (RRF, weights 0.3/0.7) ===
  #1  rrf=0.016393 c3 病假工资：病假期间工资按当地最低工资标准的80%发放
  #2  rrf=0.016129 c1 员工手册：年假五天，病假需要医院证明，旷工以零点五天
  #3  rrf=0.015799 c4 考勤管理：工作日实行打卡制度，每日打卡两次。

  c3 sparse=0.9561 | fused=0.016393
  c1 sparse=0.6513 | fused=0.016129
  c4 sparse=0.0000 | fused=0.015799
rescued by dense channel (BM25 score 0): ['c4']
next step: pass fused docs to pipeline with context_query_type='doc'
```

这份输出读出两层价值。**第一，双信号一致时冠军稳固**：病假工资 chunk 在 BM25 里以 0.9561 排第一，稠密通道也把它排第一，融合后 0.0164 稳坐头名——两路都认可的文档，融合只会加固它的位置。**第二，稠密通道救回了 BM25 的盲区**：考勤 chunk c4 的 BM25 得分是 0.0000（查询里没有一个词与它词面重合），单靠 BM25 它永远进不了候选；但稠密通道凭语义把它排到第 3，融合后进入 top-3，这正是「三个臭皮匠」的意义：**BM25 的盲区由 embedding 补位，融合后的候选集比任何单路都完整**。输出最后一行是实战衔接的关键：融合文档不再重新检索，以 `context_query_type='doc'` 直通 pipeline，9-12 篇埋的三类型路由在这里完成闭环。

## 小结

- 融合检索四步落地：jieba 分词建 BM25 稀疏检索器（`BM25Retriever.from_documents` + preprocess_func，k=3）→ 向量集合 `as_retriever` 转稠密检索器 → `EnsembleRetriever(weights=[0.3, 0.7])` 组装 → 融合文档以 doc 类型直通 pipeline。
- jieba 分词是 BM25 的中文前置：分词后的语义词组（如「病假」）在词频统计和文字匹配中最有意义。
- 权重 [0.3, 0.7] 表示更看重稠密语义检索，即 RRF 公式中各检索方法的总体权重，由 EnsembleRetriever 内部完成融合分数计算与排序。
- 实测复现组装与融合算术：双信号一致的文档稳坐冠军，BM25 得分为 0 的盲区文档（c4）被稠密通道救进 top-3，融合候选集比任何单路完整。
- 课程实测确认闭环价值：给定融合检索送来的正确上下文，大语言模型的生成比较可靠；配套 RAG 优化方案提到本地可用 rank_bm25 建内存索引，十行代码加装融合能力。

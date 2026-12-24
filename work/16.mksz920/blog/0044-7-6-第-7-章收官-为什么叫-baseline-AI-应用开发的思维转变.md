---
disableNunjucks: true
title: "第 7 章收官：为什么叫 baseline——AI 应用开发的思维转变"
date: 2026-11-22 10:26:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 第 7 章收官：为什么叫 baseline——AI 应用开发的思维转变

第 7 章从需求分析一路走到能跑的 baseline RAG，收官要做两件事：把本章的四步闭环收拢成一张图，然后回答一个贯穿全章的问题——**为什么这个能正常回答问题的系统，只叫 baseline 而不叫成品？**答案背后是 AI 应用开发与传统软件开发的一次思维转变，它决定了第 8 章为什么要专门讲评估。

## 本章走过的四步

按软件开发的过程回顾，制度问答助手 baseline 走了四步：

```mermaid
flowchart LR
    A["需求分析 痛点/功能/数据源"] --> B["技术选型 六件工具"]
    B --> C["总体设计 两条流水线"]
    C --> D["动手实现 baseline RAG"]
    D --> E["? 未做完备性测试"]
```

前两篇覆盖需求分析（痛点分析、功能需求、数据源依赖），第三、四篇完成技术选型与总体设计，第五篇实战实现了系统。图上最后那个问号，就是下面要回答的问题。

## 为什么叫 baseline：符合上线要求是存疑的

直接给出结论：我们称它为 baseline（基线版本），是因为它没有经过完备性测试，**这个系统是否符合上线要求是存疑的**。

「演示时能答对两三个问题」和「任何员工问任何制度问题都能可靠回答」之间隔着一条鸿沟。课程里测试过的问题寥寥数个，而员工的问法千奇百怪；更关键的是，即便检索和生成在演示里表现良好，我们也没有任何量化的手段证明这个水平是稳定的。所以正确的定位是：baseline 是一个**可测试的起点**，后续要在它的基础上快速迭代测试，以获取更优的版本。

## 流程相同，内核不同

把镜头拉远看整个软件开发生命周期：需求 → 设计 → 开发 → 测试 → 发布 → 运维。传统软件开发是这样走的，我们开发制度问答助手也是这样走的：**总流程一样，但每个环节的实施细节不一样**，差异集中体现在一件事上：如何应对不确定性。

| 维度 | 传统软件开发 | AI 应用开发 |
|---|---|---|
| 结果确定性 | 针对功能需求，按设计方案开发，输出结果**确定**：进入开发之前就知道开发的结果 | 大模型生成结果有一定**随机性**（可能出错），加上用户输入的多样性，结果带着不确定性成分 |
| 开发-测试模式 | 沿着方案设计开发，明确结果导向，**一步到位** | **开发-测试-开发-测试**循环：先做 baseline，多次迭代，逐步提升性能 |
| 底层逻辑 | 基于**规则**，是确定性的 | 基于**智能**，可能存在不确定因素 |

传统开发像按图纸盖房子：图纸画完，房子长什么样已经定了，施工只是把确定性兑现。AI 应用开发引入了「智能」这个新变量：即使设计方案完全定下来，大模型面对同一句话也可能给出不同的回答，用户输入更是无法穷举，所以**在开发一开始时，无法准确知道开发的结果是否符合预期**。这是智能带来的代价（当然，如果智能足够强大，或许就不存在这个问题了，但当下它存在）。

## baseline 思维：先可测，再迭代

因为结果无法预知，AI 应用开发的方法论就变成了：**快速构建一个可测试的基线版本 → 构建符合业务场景的测试数据 → 对 baseline 做测试评估 → 根据评估效果迭代改进 → 循环往复**。上线不是终点：最初的测试数据未必覆盖实际的所有应用场景，发布后还要持续收集线上运维数据，喂给下一轮迭代。这个循环在机器学习、深度学习的模型训练里同样适用，它不是 RAG 的特例，而是 AI 工程的通法。

```mermaid
flowchart LR
    A["构建可测试的 baseline"] --> B["构建业务测试集"]
    B --> C["测试评估"]
    C -->|达标| D["发布上线"]
    C -->|未达标| E["迭代改进"]
    E --> B
    D --> F["收集运维数据"]
    F --> B
```

这个循环怎么落地？用一个纯标准库的演示把它跑一遍。下面的程序给 baseline 建了一个 5 题的小测试集（每题带「正确检索必须召回的关键词」），然后用同一套真实检索代码（余弦相似度，embedding 用确定性哈希向量桩，已声明）评估三个版本：v0 基线（20 字符分块、无重叠、top-1）；v1 加 4 字符重叠；v2 再把 top-k 放宽到 2：

```python
# -*- coding: utf-8 -*-
"""Baseline-think demo (stdlib only, Python 3.7).

Build a tiny QA test set, evaluate the RAG baseline, iterate on REAL
parameters (chunk overlap, retrieval top-k), show the metric moving.
Embedding is a deterministic char-bigram hash vector (STUB, declared);
no LLM is involved - the metric is retrieval hit rate: does any retrieved
chunk contain the expected keyword? All retrieval computations are REAL.
DIM=256 keeps hash collisions low enough for stable behaviour.
"""
import hashlib
import math

DIM = 256

DOCS = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
]

# (question, expected keyword that a correct retrieval must surface)
TESTSET = [
    (u"年假有几天", u"年假"),
    (u"旷工怎么处理", u"旷工"),
    (u"住宿限额是多少", u"住宿"),
    (u"坐高铁能报销吗", u"高铁"),
    (u"出差补贴怎么补", u"补助"),
]


def embed(text):
    vec = [0.0] * DIM
    text = text.replace(u" ", u"").replace(u"\n", u"")
    for i in range(len(text) - 1):
        bg = text[i:i + 2]
        h = int(hashlib.md5(bg.encode(u"utf-8")).hexdigest(), 16)
        vec[h % DIM] += 1.0
    return vec


def cosine(a, b):
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return sum(x * y for x, y in zip(a, b)) / (na * nb)


def build_kb(chunk_size, overlap):
    store = []
    step = chunk_size - overlap if chunk_size > overlap else 1
    for doc in DOCS:
        i = 0
        while i < len(doc):
            c = doc[i:i + chunk_size]
            store.append({u"text": c, u"vec": embed(c)})
            i += step
    return store


def hit(question, store, k, keyword):
    qv = embed(question)
    scored = sorted(((cosine(qv, it[u"vec"]), it[u"text"]) for it in store),
                    key=lambda p: p[0], reverse=True)
    return any(keyword in t for _, t in scored[:k])


def evaluate(version, chunk_size, overlap, k):
    kb = build_kb(chunk_size, overlap)
    misses = [(q, kw) for q, kw in TESTSET if not hit(q, kb, k, kw)]
    hits = len(TESTSET) - len(misses)
    print("v{:<12} chunk_size={:<3} overlap={:<2} top-k={} -> chunks={} hit rate {}/{}".format(
        version, chunk_size, overlap, k, len(kb), hits, len(TESTSET)))
    return misses


if __name__ == u"__main__":
    print("=== test-set evaluation: baseline then two iterations ===")
    m0 = evaluate(u"0 baseline", 20, 0, 1)
    m1 = evaluate(u"1 +overlap", 20, 4, 1)
    m2 = evaluate(u"2 +topk", 20, 4, 2)
    print("=== persistent miss after all iterations ===")
    for q, kw in m2:
        print("  MISS '{}' (needs keyword '{}') - no chunk/param fix, needs a semantic embedding".format(q, kw))
```

本机 Python 3.7.4 实测输出：

```text
=== test-set evaluation: baseline then two iterations ===
v0 baseline   chunk_size=20  overlap=0  top-k=1 -> chunks=4 hit rate 2/5
v1 +overlap   chunk_size=20  overlap=4  top-k=1 -> chunks=6 hit rate 2/5
v2 +topk      chunk_size=20  overlap=4  top-k=2 -> chunks=6 hit rate 4/5
=== persistent miss after all iterations ===
  MISS '出差补贴怎么补' (needs keyword '补助') - no chunk/param fix, needs a semantic embedding
```

三个版本的读法，正是 baseline 思维的全部要义：

- **v0 → 2/5**：baseline 的真实水平被数字戳穿了。「演示看起来不错」和「2/5 的召回率」是两回事，这就是为什么必须先有可测试的版本，感觉不能当指标。
- **v1 → 2/5**：加了重叠没涨分。诚实的评估会告诉你有些改动无效，迭代不保证每次都涨，无效改动只有测了才知道，避免了在错误方向上继续投入。
- **v2 → 4/5**：放宽 top-k 后「旷工」「高铁」两个失败被修复（关键词被切到 chunk 边界或排序靠后的问题，靠多召回几条弥补），但——
- **「出差补贴怎么补」始终 miss**：查询用的是「补贴」，文档里写的是「补助」，两个字面完全不同的词指向同一语义。这不是分块或召回数量能修的，**参数迭代到头了，要换的是 embedding 模型本身**：这恰好解释了课程选型篇的伏笔：为什么 MTEB 榜单上 M3 的再训练版本是现成的升级路径。迭代改进有时改参数，有时换组件，而「何时该换组件」只有测试数据能告诉你。

## 小结

- 第 7 章四步闭环：需求分析（痛点/功能/数据源）→ 技术选型 → 总体设计 → 实现 baseline RAG；没做完备性测试，所以它只配叫 baseline。
- 传统软件开发与 AI 应用开发的流程相同（需求→设计→开发→测试→发布→运维），内核不同：前者基于规则、结果确定、一步到位；后者基于智能、带随机性与输入多样性，开发之初无法预知结果是否符合预期。
- AI 应用开发的对策是 baseline 思维：快速构建可测试的基线版本，用业务测试集评估，按评估结果迭代改进；上线后继续收集运维数据驱动下一轮迭代，这与 ML/DL 模型训练的方法论同构。
- 实测演示了完整的评估-迭代循环：baseline 2/5、无效改动不涨分、top-k 放宽到 4/5，而同义词缺口（补贴 vs 补助）暴露了参数迭代的边界：该换 embedding 了。
- 思维转变一句话概括：传统开发交付「确定的实现」，AI 应用开发交付的是**持续收敛的评估循环**。第 8 章的 RAG 评估正是这个循环的工程化。

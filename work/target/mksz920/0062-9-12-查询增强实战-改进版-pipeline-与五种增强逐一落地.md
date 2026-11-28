---
disableNunjucks: true
title: "查询增强实战：改进版 pipeline 与五种增强逐一落地"
date: 2026-11-22 11:02:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 查询增强实战：改进版 pipeline 与五种增强逐一落地

原理讲完（9-4），组件备齐（9-11），接下来把五种查询增强技术逐一装到制度问答模块上。动手前先做一件准备工作：把 baseline 的 RAG pipeline 升级成**改进版**：它要能承接五种增强各自的产物。之后按 Query2doc、HyDE、子问题查询、查询改写、Task Step Back 的顺序逐个落地，每种都附课程实测的前后对比。

## 改进版 pipeline：一个入口，三种检索类型

五种查询增强的产物形态各不相同：Query2doc 产出的是**拼接后的文本查询**，HyDE 产出的是**embedding 向量**，子问题查询与查询改写产出的是**新问题**，而有的增强（如多索引）直接产出**文档列表**。所以改进版 pipeline 的关键是增加一个 `context_query` 参数承载增强内容，并按其**类型**路由检索方式（课程演示代码）：

```python
# 来源：课程视频演示（7_rag_retriever_online.ipynb，节选）
def run_rag_pipeline(query, context_query, context_query_type, k=3,
                     prompt_template=prompt_template, temperature=0.1):
    if context_query_type == "vector":
        related_docs = zhidu_db.similarity_search_by_vector(context_query, k=k)
    elif context_query_type == "doc":
        related_docs = context_query
    else:  # "query" -> 文本检索
        related_docs = zhidu_db.similarity_search(context_query, k=k)
    context = "\n".join("上下文{}：{}".format(i + 1, doc.page_content)
                        for i, doc in enumerate(related_docs))
    # question + context 填入提示词模板（LangChain PromptTemplate.format），
    # 区分流式/非流式输出，非流式时用 temperature 控制生成多样性
```

三个设计点：其一，`context_query_type` 有三种取值，**vector** 走 `similarity_search_by_vector`（按 embedding 向量检索，HyDE 用），**doc** 直接把已有文档列表赋给相关文档变量（跳过检索），**query** 走常规文本检索；其二，检索到的文档拼接成「上下文1：…/上下文2：…」的编号格式，并把用户问题与上下文打印出来便于人工核查；其三，温度参数被显式暴露出来控制生成多样性，提示词模板改用 LangChain 的 `PromptTemplate.format` 生成（question 和 context 作为输入变量），告别手拼字符串。三种路由的分流与汇合如下：

```mermaid
flowchart TB
    Q["query 用户问题"] --> P
    E["context_query 增强产物"] --> T{"context_query_type 类型路由"}
    T -- query --> R1["文本检索 similarity_search"]
    T -- vector --> R2["向量检索 search_by_vector"]
    T -- doc --> R3["已有文档 直接放行"]
    R1 --> P["编号拼接上下文 上下文1/上下文2"]
    R2 --> P
    R3 --> P
    P --> F["PromptTemplate.format 组装提示词"]
    F --> L["LLM temperature 控制多样性"]
```

这一套路由逻辑可以用纯标准库完整验证。下面的程序实现同样的三分支（BM25 真实算术；embedding 用哈希向量桩，已声明），验证三种类型的检索路由（真实运行时 vector 类型用的是 BGE-M3 的 embedding 函数）：

```python
# -*- coding: utf-8 -*-
"""Improved RAG pipeline routing reproduced with stdlib (Python 3.7).

The lesson's run_rag_pipeline accepts a context_query plus its TYPE and
routes retrieval accordingly:
  type="query"  -> text search (BM25-like; here the real BM25 from 9-3)
  type="vector" -> vector search by embedding (cosine on a hash-vector
                   stub; a real run uses the BGE-M3 embedding function)
  type="doc"    -> documents already retrieved (passed straight through)
The retrieved docs are joined as numbered context lines, exactly like the
lesson's pipeline ("上下文1：..."). Arithmetic is real; the embedding is a
declared stub.
"""
import hashlib
import math

K = 1.5
B = 0.75
DIM = 256

CHUNKS = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
]


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def embed(text):
    """STUB embedding (declared): char-bigram hash vector."""
    vec = [0.0] * DIM
    text = text.replace(u" ", u"").replace(u"\n", u"")
    for i in range(len(text) - 1):
        h = int(hashlib.md5(text[i:i + 2].encode(u"utf-8")).hexdigest(), 16)
        vec[h % DIM] += 1.0
    return vec


def cosine(a, b):
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return sum(x * y for x, y in zip(a, b)) / (na * nb)


def bm25_rank(query, chunks):
    docs = [bigrams(c) for c in chunks]
    N = len(docs)
    lengths = [len(d) for d in docs]
    mean_len = sum(lengths) / float(N)
    df_map = {}
    for d in docs:
        for t in set(d):
            df_map[t] = df_map.get(t, 0) + 1
    qt = set(bigrams(query))
    scored = []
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
        scored.append((s, chunks[i]))
    scored.sort(reverse=True)
    return scored


def vector_rank(vec, chunks):
    scored = [(cosine(vec, embed(c)), c) for c in chunks]
    scored.sort(reverse=True)
    return scored


def run_rag_pipeline(context_query, context_query_type, k=2):
    """Route retrieval by context_query type, then join numbered contexts."""
    if context_query_type == u"vector":
        ranked = vector_rank(context_query, CHUNKS)
    elif context_query_type == u"doc":
        ranked = [(1.0, doc) for doc in context_query]
    else:  # "query" -> text retrieval
        ranked = bm25_rank(context_query, CHUNKS)
    related = [c for _, c in ranked[:k]]
    context = u"\n".join(u"上下文{}：{}".format(i + 1, c) for i, c in enumerate(related))
    return related, context


if __name__ == u"__main__":
    print("=== route 1: type='query' (text search, real BM25) ===")
    related, ctx = run_rag_pipeline(u"旷工怎么处理", u"query")
    print(ctx)
    print()
    print("=== route 2: type='vector' (cosine over embedding stub) ===")
    related, ctx = run_rag_pipeline(embed(u"旷工怎么处理"), u"vector")
    print(ctx)
    print()
    print("=== route 3: type='doc' (docs passed through, e.g. from query2doc) ===")
    related_docs, _ = run_rag_pipeline(
        u"旷工怎么处理 请假规定 旷工以零点五天为单位", u"query")
    related, ctx = run_rag_pipeline(related_docs, u"doc")
    print(ctx)
```

本机 Python 3.7.4 实测输出（三条路由检索结果一致，均为旷工 chunk 位居上下文 1）：

```text
=== route 1: type='query' (text search, real BM25) ===
上下文1：员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。
上下文2：差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。

=== route 2: type='vector' (cosine over embedding stub) ===
上下文1：员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。
上下文2：差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。

=== route 3: type='doc' (docs passed through, e.g. from query2doc) ===
上下文1：员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。
上下文2：差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。
```

三条路由殊途同归，文本检索、向量检索、文档直通三种入口，最终都产出同样格式的编号上下文。这就是改进版 pipeline 的价值：**一个入口兼容所有增强产物**，后面的增强实现只需关心「生产什么样的 context_query」，不再操心检索细节。

## Query2doc 落地：角色设定决定伪文档质量

`query_to_doc(query)` 的实现很轻：设计一个生成伪文档的提示词，**把智能问答助手的角色描述加进来**，任务描述直接让它回答问题，LLM 即产出伪文档，把输入问题和伪文档拼接（加分隔符便于查看）作为新的 context_query 走文本检索。

课程的实测对比极有说服力。测试问题问得宽泛不准确：「我们公司有什么规定来着？」，**原始 pipeline 的回答没有特别有价值的内容**；经 Query2doc 增强后，回答提供了**加班的规定、请假的规定，以及病假、事假、产假的规定**等有价值信息，一定程度上回答了这个宽泛问题。差异的来源看伪文档就明白：它包含了加班、考勤等公司制度相关关键词，能与知识库匹配上。这里有个关键细节：**伪文档之所以长成「公司制度」的样子，全靠提示词里的角色设定**：它约束 LLM 在公司制度范畴内发挥，不会天马行空。

## HyDE 落地：向量化平均后按向量检索

HyDE 直接用 LangChain 的封装类 `HypotheticalDocumentEmbedder`。实现流程：设计提示词模板（同样加角色描述 + 问题变量）→ 用 `LLMChain` 构建「生成伪文档」的链 → 传入该链与 embedding 函数实例化假设文档 embedding 类 → 输入 query，类内部生成伪文档并转向量返回。函数还实现了 9-4 篇提过的 `include_original` 选项：**若包含原问题，则把 query 也转成 embedding，与假设文档的 embedding 求平均后返回**；否则直接返回假设文档的 embedding。一个工程细节：向量是 numpy float 类型，要**转换成普通 float** 才能被向量搜索支持。

使用时，HyDE 返回的向量作为 `context_query` 传入 pipeline，`context_query_type` 设为 **vector**（检索 k=3）。课程实测：同样的宽泛问题，经 HyDE 增强后的回答**更具体、更有价值**。

## 子问题查询落地：拆解、检索、综合

`sub_question(query)` 第一步是把复杂问题拆成小问题，拆解提示词的设计包含：角色引入 + 目的说明（更容易理解员工的意图）+ **拆解步骤**（先找出问题的核心，再根据核心拆成多个子问题），并对子问题提出质量要求：必须与原问题相关、尽可能明确。提示词模板建好后用 `LLMChain` 构建生成子问题的链，输入 query、取回答 text、按分隔符切开返回子问题列表。

课程用一个复杂问题实测（拆出约 7 个子问题，覆盖病假规定的各个方面，例如「公司对于因病请假的具体规定是什么？」「出差期间生病，公司的请假流程和规定有特殊规定吗？」「病假期间，公司如何计算工资？」）。然后**遍历子问题列表**，把每个子问题送进 RAG pipeline 生成各自的答案，病假规定的回答相当详细。这些子问题的回答合起来，基本可以回答最初的复杂问题：这就是子问题查询的价值，拆解保住了复杂问题的每个语义分支，没有一个被检索遗漏。

## 查询改写落地：多角度转述丰富信息

`question_rewrite(query)` 的重点是改写提示词：角色描述 + 要求**从不同层次生成问题的转述版本，使其更易于检索**，并让转述版本中**增加规章制度的关键词**以丰富信息。课程特别提醒：提示词文本可以不断尝试不同写法，找到生成效果好的那版（这条经验与 9-10 篇「用分支管理提示词版本」直接呼应）。实现同样是提示词模板 + `LLMChain`，返回改写后的 text。

实测：「我有事外出要怎么办？」经改写产生多个转述版本，例如「临时外出应当要进行什么样的申请」「突发情况下临时外出有什么规定」，转述后的问题检索到的上下文更贴切，LLM 给出的答案包含**申请流程以及如何走流程：事先向负责人说明情况，然后在钉钉上提交申请**。查询改写让改写后的查询更全面地反映原始问题的意图，信息更丰富，检索更有价值，答案更准确。

## Step Back 落地：few-shot 例子要贴场景

`take_step_back(query)` 的实现是五种里最「提示词工程」的。抽象概括是个抽象任务，**必须给大语言模型例子参考**，且例子要与应用场景相关，生成的抽象问题才有针对性。课程给了两个例子：「外婆去世了，要回去几天」，抽象后是想问丧假的假期规定；「去北京出差」，想了解出差的费用规定。

实现细节有四处：其一，例子的提示词模板用**对话型模板**（如 `ChatMessagePromptTemplate`），指定对话角色，输入是 human、输出是 AI，变量对应例子里的 key；其二，用 few-shot 提示词模板把例子与例子模板组装；其三，最终提示词模板也是对话型，**任务描述放在 system 角色**（角色描述 + 要求根据输入问题归纳提炼、转化为与公司规章制度相关的一般性问题，更容易捕捉问题意图），拼上例子部分，最终变量放在 user 角色；其四，推理 chain 用竖线构建（提示词模板 → LLM → StrOutputParser 字符输出解析器），并处理了一个工程坑：千问模型的输出在结束符之后还有内容，**做了截断把尾部去掉**。

实测：「我有事外出要怎么办？」经 step back 转换成**「员工因私事需要请假外出的流程和规定是什么？」**：目的性更明确、与应用领域更接近、更能体现问题的真实意图；以这个抽象问题去检索，大语言模型给出了比较准确的答案。

## 小结

- 改进版 pipeline 的核心是 `context_query` + 类型路由：vector 按向量检索、query 按文本检索、doc 直接放行已有文档；实测三种路由殊途同归，一个入口兼容所有增强产物。
- Query2doc：角色设定 + 「直接回答问题」的提示词生成伪文档；宽泛问题「我们公司有什么规定来着」从无价值回答变成覆盖加班/请假/病假事假产假的有价值回答，角色设定防止伪文档天马行空。
- HyDE：LangChain 的 HypotheticalDocumentEmbedder 封装，支持 include_original 向量平均；numpy float 要转普通 float；产出向量走 vector 类型检索，回答更具体。
- 子问题查询：拆解提示词带「先找核心再拆子问题」的步骤；实测拆出约 7 个病假子问题，遍历检索生成后综合，复杂问题的每个分支都有答案。
- 查询改写：多角度转述 + 增加制度关键词；「我有事外出」改写后检索命中申请流程（负责人说明 + 钉钉提交）；提示词要反复试出好写法。
- Step Back：抽象概括必须给贴场景的 few-shot 例子（对话型模板 human/AI、任务描述放 system）；「我有事外出」抽象为「员工因私事请假的流程和规定」，并处理了模型结束符后的冗余输出。

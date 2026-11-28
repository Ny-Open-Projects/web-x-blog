---
disableNunjucks: true
title: "Self-RAG 实战（上）：用 LangGraph 把评估装进工作流"
date: 2026-11-22 11:12:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# Self-RAG 实战（上）：用 LangGraph 把评估装进工作流

9-9 篇讲过 Self-RAG 的新范式：在 RAG 流程的每个关键步骤后面加一道「评估」，再根据评估结果的好坏动态选择策略，检索的文档不相关就换查询再来，生成的答案没用就改写问题重试。现在把它真正装进制度问答模块。落地的工具是 **LangGraph**：把整条 pipeline 拆成若干个节点，节点之间用边连接成一张图，评估步骤也设计成节点。上篇先实现四个执行节点和三个评估链，下篇补上判别节点、条件边和图的编译运行。先看整张工作流的全貌：

```mermaid
flowchart TD
    Q["question 用户问题"] --> R["retrieve 检索节点"]
    R --> GD["grade_documents 文档相关性判别"]
    GD -->|"不相关 且未超阈值"| Q2D["transform_query2doc 生成假设文档"]
    Q2D --> R
    GD -->|"相关"| G["generate 生成答案"]
    G --> GA["grade_answer 有用性与支持度判别"]
    GA -->|"有用且被支持"| E["END 结束"]
    GA -->|"无用"| RW["transform_query_rewrite 查询改写"]
    RW --> R
```

图里的三处菱形分叉正是 Self-RAG 的灵魂：**文档相关性、答案有用性、答案支持度**三个判别点。判别结果决定流程走向：不相关走「假设文档」补救，无用走「查询改写」补救，形成了会自我纠错的 RAG。

## LangGraph：把 chain 封装成工作流

LangGraph 可以理解为对 chain 的工作流封装：**节点执行特定任务，边定义数据在任务之间的流动**，评估步骤同样是一个节点。用两张图对比更直观：chain 是「提示词 → 大模型 → 解析器」的单向流水线，LangGraph 则允许数据回流：

```mermaid
flowchart LR
    subgraph chain["chain 单向流水线"]
        P["prompt"] --> L["llm"] --> O["parser"]
    end
    subgraph graph["LangGraph 工作流"]
        N1["节点A"] --> N2["节点B"]
        N2 -->|"条件边：评估不通过"| N1
    end
```

chain 走到底就结束，LangGraph 的条件边可以让流程回到上游节点重试。实现 Self-RAG 需要的关键类是 `StateGraph`（状态图）和 `END`（终点标记），加上 LangChain 的提示词模板与解析器：

```python
from langchain.prompts import PromptTemplate
from langchain_core.output_parsers import StrOutputParser
from typing import Dict, TypedDict
from langgraph.graph import END, StateGraph
```

## 节点解剖：输入、任务、输出

每个节点固定由三部分组成：**输入**（通常是一个字典，存放节点间流动的数据和整个流程共享的状态）、**任务执行**（调用具体方法）、**输出**（把结果打包成同样结构的字典交给下一个节点）。上一个节点的输出就是下一个节点的输入，所以节点里将来会被下游用到的信息都要放进输出，哪怕本节点用不上，也要**透传**下去，这是节点间传递信息的媒介。

输出里有两类特殊的共享状态：`query2doc_count` 和 `rewrite_count`，分别统计 query2doc（生成假设文档）和查询改写两个节点执行的次数。统计它们的原因在流程图里就能看出来：文档判别不相关 → query2doc → 重新检索 → 还是判别不相关 → 再 query2doc……**如果检索一直命中不相关的文档，这就是一个死循环**，token 会一直空烧。给这两个节点设执行次数阈值，超过阈值就不再进入补救分支、直接进入下一个节点，流程才能保证终止。

## 四个执行节点的实现

### 检索节点：一个分支决定用什么查询

检索节点把之前 RAG pipeline 里的检索模块抽离出来：输入问题，去向量集合检索相关文档，把文档列表和拼接好的上下文一起返回。关键是那个分支。流程图显示检索节点的输入不一定是原始问题，可能是假设文档（query2doc 的产物）或改写后的新问题（rewrite 的产物），它们统一放在 `context_query` 里：

```python
def retrieve(state):
    print("---retrieve---")
    state_dict = state["keys"]
    question = state_dict["question"]
    context_query = state_dict.get("context_query", None)
    query2doc_count = state_dict.get("query2doc_count", 0)
    rewrite_count = state_dict.get("rewrite_count", 0)

    # task: context_query 非空说明上游做过查询增强
    if context_query is not None:
        documents, context = rag_retrieve(context_query, k=3)
    else:
        documents, context = rag_retrieve(question, k=3)

    # node output: 结果 + 透传的共享状态
    return {"keys": {"context": context,
                     "question": question,
                     "documents": documents,
                     "query2doc_count": query2doc_count,
                     "rewrite_count": rewrite_count}}
```

`context_query` 为空就用原始问题检索，非空就直接用增强后的查询检索，一个 if 就让同一个节点同时服务首次检索和补救重试。

### 两个查询增强节点：包一层输入输出就行

query2doc 和查询改写的核心函数在 9-12 篇已经实现过，这里只需把它们封装成节点：执行任务、把结果放进 `context_query`、计数加一、其余信息透传：

```python
def transform_query2doc(state):
    print("---transform_query2doc---")
    state_dict = state["keys"]
    question = state_dict["question"]
    documents = state_dict["documents"]
    context = state_dict["context"]
    query2doc_count = state_dict.get("query2doc_count", 0)
    rewrite_count = state_dict.get("rewrite_count", 0)

    context_query = query2doc(question)      # 生成假设性文档

    return {"keys": {"context": context,
                     "documents": documents,
                     "question": question,
                     "context_query": context_query,
                     "query2doc_count": query2doc_count + 1,
                     "rewrite_count": rewrite_count}}


def transform_query_rewrite(state):
    print("---transform_query_rewrite---")
    state_dict = state["keys"]
    question = state_dict["question"]
    documents = state_dict["documents"]
    context = state_dict["context"]
    query2doc_count = state_dict.get("query2doc_count", 0)
    rewrite_count = state_dict.get("rewrite_count", 0)

    context_query = question_rewrite(question)   # 改写问题

    return {"keys": {"context": context,
                     "documents": documents,
                     "question": question,
                     "context_query": context_query,
                     "query2doc_count": query2doc_count,
                     "rewrite_count": rewrite_count + 1}}
```

两个节点结构完全对称，唯一差别是调用的增强方法和递增的计数器：各自记各自的次数，后续阈值判断才能分别生效。

### 生成节点：把 pipeline 的生成部分搬进来

生成节点取最初实现的 RAG pipeline 中的生成部分：拼接上下文、填提示词模板（就是最初设计的那份）、以 RAG chain 的方式调用大模型、解析出答案放进 `generation`：

```python
def generate(state):
    print("---generate---")
    state_dict = state["keys"]
    question = state_dict["question"]
    documents = state_dict["documents"]
    context = state_dict["context"]
    query2doc_count = state_dict.get("query2doc_count", 0)
    rewrite_count = state_dict.get("rewrite_count", 0)

    # task: 提示词模板变量就是问题与上下文
    prompt = PromptTemplate(
        input_variables=["question", "context"],
        template=prompt_template,
    )
    rag_chain = prompt | langchain_llm | StrOutputParser()
    generation = rag_chain.invoke({"context": context, "question": question})

    return {"keys": {"context": context,
                     "question": question,
                     "documents": documents,
                     "generation": generation,
                     "query2doc_count": query2doc_count,
                     "rewrite_count": rewrite_count}}
```

## 三个评估链：Self-RAG 的判别核心

Self-RAG 的重点是在流程中加入三种判别：**文档与问题的相关性**、**答案对问题的有用性**、**答案与上下文的事实一致性（支持度）**。三种判别都借大语言模型的能力来做，各自配一套提示词，输出统一为 `Yes`/`No` 二元分类。这套「让大语言模型当评分员」的思路与第 8 章 Ragas 的评估指标同源，差别在于 Ragas 是生成之后的事后评估，Self-RAG 把判别嵌进流程、实时参与决策。其中文档相关性评估链的提示词把模型定位成「评分员」，告诉它负责评估检索到的文档与用户问题的相关性，并给出相关性的定义：文档中包含与问题相关的关键词或语义信息即判相关。另外两条评估链的完整提示词如下：

```python
answer_useful_prompt = PromptTemplate(
    template="""您是一名评分员，针对公司规章的问题，负责评估一个答案是否对解决用户问题有用。
以下为答案：\n\n{generation}\n\n以下是用户问题：{question}\n
请给出一个二元分类 'Yes' 或 'No'，以指示答案是否对解决问题有用。""",
    input_variables=["generation", "question"],
)
answer_useful_chain = answer_useful_prompt | langchain_llm | StrOutputParser()

answer_supported_prompt = PromptTemplate(
    template="""您是一名评分员，针对公司规章的问题，负责评估一个答案是否基于或者由一组事实支持。
以下为答案：\n\n{generation}\n\n以下是事实：\n\n{context}\n
请给出一个二元分类 'Yes' 或 'No'，以指示答案是否基于或者由一组事实支持。
不需要前言或解释。""",
    input_variables=["context", "generation"],
)
answer_supported_chain = answer_supported_prompt | langchain_llm | StrOutputParser()
```

两条链都是「提示词 → 大模型 → 字符串解析」的标准 chain 组合：有用性链看**答案与问题**的匹配（generation + question 两个变量），支持度链看**答案与事实**的匹配（generation + context 两个变量），且要求「不需要前言或解释」，因为判别结果要能被程序直接读取，这也是后面条件边能依据 `Yes`/`No` 路由的前提。

> 注意：以上 LangChain/LangGraph 代码依赖 langchain、langgraph 库与大模型 API 环境，本机不具备，未在本机验证。节点机制与状态流转的算术可以完整复现，见下节。

## 实测：节点机制、状态传递与循环防护复现

下面的程序（本机 Python 3.7.4 实测）复现 Self-RAG 的节点机制：状态字典在节点间传递、`context_query` 分支、计数器递增都是**真实执行**的逻辑；检索用**真实 BM25**；假设文档、答案文本和 Yes/No 判别**声明为模拟**（真实生成需 LLM API）；支持度判别用真实的「答案二元组在上下文中的包含率」作为 LLM 评分员的替身（已声明）：

```python
# -*- coding: utf-8 -*-
"""Self-RAG node mechanics (lesson 9-18) reproduced with stdlib (Python 3.7).

Nodes: retrieve / transform_query2doc / generate, plus grading.
State passing, counter increments and the context_query-vs-question branch
are REAL; LLM-generated texts (hypothetical doc, answer, Yes/No grades)
are DECLARED simulated (real generation needs an API). Retrieval is REAL
BM25 over a declared policy corpus. The supportedness grade uses a REAL
answer-in-context bigram containment check as a declared stand-in for the
LLM grader.
"""
import math

K = 1.5
B = 0.75
LIMIT_Q2DOC = 1   # threshold: allow only one query2doc retry (lesson rule)

QUERY = u"公司的假有哪些规定？"
CHUNKS = [
    u"事假规定：员工请事假需提前一天申请，事假期间工资停发，以半天为最小计算单位。",
    u"病假规定：病假需提供二级以上医院证明，病假期间工资按当地最低工资标准的80%发放。",
    u"婚假规定：符合法定结婚年龄的员工可享受三天婚假，需提前一周提交申请。",
    u"年假规定：工作满一年的员工每年享受五天带薪年假，需提前三天申请。",
    u"考勤管理：工作日实行打卡制度，每日打卡两次，迟到早退按旷工处理。",
    u"差旅标准：出差住宿一线城市限额五百元，伙食补助一百元，交通费用实报实销。",
]
SIM_HYPOTHETICAL_DOC = u"公司的假期包括年假、婚假、事假等：年假工作满一年每年五天；婚假三天；事假需提前一天申请。"
SIM_ANSWER = (u"工作满一年的员工每年享受五天带薪年假。"
              u"符合法定结婚年龄的员工可享受三天婚假。"
              u"员工请事假需提前一天申请。")


def bigrams(text, strip_punct=False):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    if strip_punct:
        for ch in u"，。：、；！？“”‘’":
            text = text.replace(ch, u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_ranking(query, chunks, k=3):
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
        hit = []
        for t in qt:
            tf = d.count(t)
            if tf == 0:
                continue
            df = df_map[t]
            idf = math.log(1 + (N - df + 0.5) / (df + 0.5))
            norm = K * (1 - B + B * lengths[i] / mean_len)
            s += (tf * (K + 1)) / (tf + norm) * idf
            hit.append(t)
        out.append((s, i, hit))
    out.sort(key=lambda p: p[0], reverse=True)
    return out[:k]


def rag_retrieve(q, k=3):
    top = bm25_ranking(q, CHUNKS, k)
    docs = [CHUNKS[i] for _, i, _ in top]
    context = u"\n".join(docs)
    return docs, context, top


def containment_ratio(answer, context):
    """REAL stand-in for the LLM supportedness grader: fraction of the
    answer's char-bigrams present in the context."""
    a_bg = set(bigrams(answer, strip_punct=True))
    c_bg = set(bigrams(context, strip_punct=True))
    if not a_bg:
        return 0.0
    return float(len(a_bg & c_bg)) / len(a_bg)


def retrieve(state):
    out = dict(state)
    q = out.get("context_query") or out["question"]   # course branch, REAL
    docs, context, top = rag_retrieve(q, 3)
    out["documents"] = docs
    out["context"] = context
    out["_retrieval_query"] = q
    out["_top_hits"] = [(round(s, 4), i + 1, hit) for s, i, hit in top]
    return out


def transform_query2doc(state):
    out = dict(state)
    out["context_query"] = SIM_HYPOTHETICAL_DOC       # DECLARED simulated LLM
    out["query2doc_count"] = out.get("query2doc_count", 0) + 1
    return out


def generate(state):
    out = dict(state)
    out["generation"] = SIM_ANSWER                    # DECLARED simulated LLM
    return out


if __name__ == u"__main__":
    print("=== scenario: weak retrieval -> query2doc retry -> grounded answer ===")
    state = {"question": QUERY, "context_query": None,
             "query2doc_count": 0, "rewrite_count": 0}
    print("[retrieve] context_query=None -> use question branch (REAL BM25)")
    state = retrieve(state)
    for s, i, hit in state["_top_hits"]:
        print("  score={:.4f} c{} hits={}".format(s, i, hit))
    print("[grade_documents] LLM grader (DECLARED simulated) -> 'no' "
          "(only one weak high-DF hit observed)")
    state = transform_query2doc(state)
    print("[transform_query2doc] set context_query (DECLARED simulated), "
          "query2doc_count={}".format(state["query2doc_count"]))
    print("[retrieve] context_query branch (REAL BM25)")
    state = retrieve(state)
    for s, i, hit in state["_top_hits"]:
        print("  score={:.4f} c{} hits={}".format(s, i, hit))
    print("[grade_documents] LLM grader (DECLARED simulated) -> 'yes'")
    print("[generate] answer (DECLARED simulated): {}".format(SIM_ANSWER))
    state = generate(state)
    ratio = containment_ratio(state["generation"], state["context"])
    print("[grade_answer] supportedness (REAL containment stand-in): "
          "ratio={:.3f} -> {}".format(ratio, "yes" if ratio >= 0.9 else "no"))
    print("[grade_answer] usefulness (DECLARED simulated) -> 'yes'")
    print("final state: query2doc_count={} rewrite_count={} documents={}".format(
        state["query2doc_count"], state["rewrite_count"], len(state["documents"])))
    print()
    print("=== loop-risk demo: why the counter exists (rule REAL, grader scripted) ===")
    count = 0
    for round_no in (1, 2):
        if count < LIMIT_Q2DOC:
            count += 1
            print("round {}: grader says 'no' (scripted); count={} < {} -> allow query2doc retry"
                  .format(round_no, count - 1, LIMIT_Q2DOC))
        else:
            print("round {}: grader says 'no' (scripted); count={} >= {} -> force proceed to generate"
                  .format(round_no, count, LIMIT_Q2DOC))
    print("without the counter, 'retrieve -> grade no -> query2doc' would loop forever")
```

本机 Python 3.7.4 实测输出：

```text
=== scenario: weak retrieval -> query2doc retry -> grounded answer ===
[retrieve] context_query=None -> use question branch (REAL BM25)
  score=0.4630 c4 hits=['规定']
  score=0.4506 c3 hits=['规定']
  score=0.4279 c1 hits=['规定']
[grade_documents] LLM grader (DECLARED simulated) -> 'no' (only one weak high-DF hit observed)
[transform_query2doc] set context_query (DECLARED simulated), query2doc_count=1
[retrieve] context_query branch (REAL BM25)
  score=16.5765 c4 hits=['天申', '年假', '请。', '满一', '申请', '工作', '作满', '五天', '每年', '提前', '三天', '一年', '需提']
  score=9.7723 c1 hits=['假期', '一天', '天申', '申请', '提前', '事假', '假需', '需提', '前一']
  score=7.2469 c3 hits=['请。', '申请', '婚假', '提前', '三天', '需提', '前一']
[grade_documents] LLM grader (DECLARED simulated) -> 'yes'
[generate] answer (DECLARED simulated): 工作满一年的员工每年享受五天带薪年假。符合法定结婚年龄的员工可享受三天婚假。员工请事假需提前一天申请。
[grade_answer] supportedness (REAL containment stand-in): ratio=0.953 -> yes
[grade_answer] usefulness (DECLARED simulated) -> 'yes'
final state: query2doc_count=1 rewrite_count=0 documents=3

=== loop-risk demo: why the counter exists (rule REAL, grader scripted) ===
round 1: grader says 'no' (scripted); count=0 < 1 -> allow query2doc retry
round 2: grader says 'no' (scripted); count=1 >= 1 -> force proceed to generate
without the counter, 'retrieve -> grade no -> query2doc' would loop forever
```

实测输出印证了三件事。**第一，`context_query` 分支确实承担了补救重试**：裸查询三个 chunk 都只命中一个高文档频率的弱词面「规定」（分数 0.43–0.46），评分员判「不相关」合情合理；一次 query2doc 后，同一检索节点用假设文档作查询，top-1 分数从 0.4630 跳到 16.5765、命中 13 个具体词面。同一节点、不同输入，这正是 `if context_query is not None` 分支存在的意义。**第二，状态与计数器随节点流转**：`query2doc_count` 从 0 变 1、`rewrite_count` 保持 0，最终状态完整携带了文档、上下文、答案与两个计数，「上一节点输出即下一节点输入」的传递机制如实工作。**第三，循环防护规则生效**：计数小于阈值时放行重试，达到阈值后强制进入生成节点——如果不做限制，「检索 → 判别不相关 → query2doc → 再检索」会永远转下去。支持度替身判别也给出了合理结果：答案二元组 95.3% 包含于上下文，判「被事实支持」。

## 小结

- Self-RAG 的落地工具是 LangGraph：节点执行任务、边定义数据流动、评估也设计成节点；工作流含 retrieve、transform_query2doc、transform_query_rewrite、generate 四个执行节点和 grade_documents、grade_answer 两个判别节点。
- 节点三段式：输入（`state["keys"]` 字典，含共享状态）→ 任务执行 → 输出（结果 + 透传）；上一节点的输出即下一节点的输入。
- `query2doc_count`/`rewrite_count` 两个计数器是防死循环的关键：检索持续判别不相关时，「检索 → query2doc → 检索」会无限循环，超过阈值的补救请求会被强制跳过。
- 检索节点的一个 if 服务两种场景：`context_query` 非空用增强查询（假设文档或改写问题），为空用原始问题。
- 三种判别（文档相关性、答案有用性、答案支持度）都由「评分员」角色的大模型完成，输出 Yes/No 二元分类；本机复现了节点机制、状态传递、计数器与阈值规则，检索分支实测显示弱信号查询（单命中 0.46 分）经一次 query2doc 后跃升为强信号（13 命中 16.58 分）。
- 适用边界：每个判别点都多一次大模型调用，成本与延迟随之上升；Self-RAG 适合「质量优先、可接受延迟」的场景，客服、合规类业务值得上。

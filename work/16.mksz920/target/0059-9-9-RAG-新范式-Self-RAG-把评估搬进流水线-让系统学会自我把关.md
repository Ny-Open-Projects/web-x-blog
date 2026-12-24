---
disableNunjucks: true
title: "RAG 新范式：Self-RAG——把评估搬进流水线，让系统学会自我把关"
date: 2026-11-22 10:56:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# RAG 新范式：Self-RAG——把评估搬进流水线，让系统学会自我把关

第 8 章建立的评估体系很强，但它有一个天然的位置缺陷：**评估发生在 RAG 生成答案之后**，我们可以说它是「事后诸葛亮」：答案都生成了，评估再准也只能指导下一次迭代。Self-RAG 回答一个更激进的问题：**能不能把判别嵌入到 RAG 生成答案之前的每一个步骤里**，让每个环节实时知道自己的结果好坏，并据此动态选择策略、自动迭代？这就是 RAG 的新范式：自我评估增强。

## 从「事后评估」到「过程判别」

先回顾整个 RAG 的完整生命周期：问题 → 检索（配合查询增强、检索增强）→ LLM 生成答案 → 评估（人工 + Ragas 自动评估）→ 根据评估迭代优化 → 多轮后策略固定 → 上线部署 → 线上发现 bad case → 再走一遍迭代优化与评估。在这条链路里，评估扮演着判别 RAG 生成答案好坏的关键角色，**但它站在流程外面，没有直接参与生成过程**。

Self-RAG 要做的事情是：**在 RAG 流程中自动加入判别的步骤**，通过判别结果动态选择该步骤可能用到的不同策略，自动迭代生成最好的答案。评估从「期末考试」变成了「每节课的随堂测验」，差别在于：考试只能事后总结，测验能当场纠偏。

## 三个判别关卡：每步一个守门员

流程中可以嵌入判别的位置有三个，正好对应三大评估标准：

```mermaid
flowchart LR
    A["检索 文档"] --> G1{"关卡1 相关性判别 文档与问题相关吗"}
    G1 -- 否 --> S1["查询增强 改写/假设文档 再检索"]
    S1 --> A
    G1 -- 是 --> B["LLM 生成答案"]
    B --> G2{"关卡2 忠实性判别 答案有上下文依据吗"}
    G2 -- 否 --> S2["多次生成尝试 / 进入下一迭代"]
    S2 --> B
    G2 -- 是 --> G3{"关卡3 可用性判别 能回答原问题吗"}
    G3 -- 能 --> Y["正确答案 y 三重把关的结果"]
    G3 -- 不能 --> S3["告知不能回答 / 新增强策略 下一迭代"]
    S3 --> B
```

- **关卡 1：判别检索文档是否相关**（文档 ↔ 问题）。只把相关文档送入大语言模型，减少干扰；如果都不相关，说明检索失效，可以采用查询增强策略（改写问题、生成假设性文档等）再检索。这一步本身就是一个迭代过程：检索、判别、增强、再检索、再判别，直到拿到足够多的相关文档才放行。迭代要有上限，比如改写只放行一次，超限就强制进入下一环节，避免在「不相关、增强、再不相关」里打转。
- **关卡 2：判别生成答案是否符合上下文**（答案 ↔ 文档的支持度）。答案能不能在上下文中找到依据，而不是模型毫无根据地胡说八道；不符合就抛弃答案、多次生成尝试（规避大模型生成随机性的影响），或者干脆告知「不知道」。
- **关卡 3：判别生成答案是否能回答问题**（答案 ↔ 问题的可用性）。能回答 → 产出正确答案 y，它是三重把关后的结果；不能 → 抛弃答案、直接告知，或者进入下一次迭代换新策略再试。

有了这三个关卡，每个模块都有了「好还是坏」的标准：好就放行进入下一步，不好就换策略重试。每一步的准确性提高了，整个 RAG 流程的准确性自然水涨船高。代价也要掂量：每个关卡多一次 LLM 判别调用，延迟与成本随之上升，适合质量优先、能接受延迟的业务场景。

## 与 Ragas 同源：一套判别，两种用法

眼熟吗？这三个关卡与 Ragas 的评估指标一一对应，课程明确指出**它们的思路是一样的，都是做判别的工作**，而且同样借助大语言模型的能力、靠判别提示词让模型给出判断：

| Ragas 评估指标 | Self-RAG 判别关卡 | 使用的时机 |
|---|---|---|
| 上下文相关性 | 关卡 1：文档与问题是否相关 | 检索后、生成前 |
| 忠实性 | 关卡 2：答案与上下文的支持度 | 生成后、返回前 |
| 答案相关性 | 关卡 3：答案能否回答问题 | 生成后、返回前 |

同一套判别能力，Ragas 用在**离线评估**（批量打分、指导迭代），Self-RAG 用在**在线过程**（实时把关、动态路由）。学会了第 8 章，这一章只是把同一件武器从靶场搬进了战场。

## 实现：从 if/else 到 LangGraph

工程实现有两条路。简单场景直接用 **if/else**：判别结果为真就走这条路，为假就换策略。但 Self-RAG 的流程天然是个**有向图**：节点是步骤（检索、判别、生成），边由判别结果决定，所以 LangChain 提供了 **LangGraph** 模块：把整个流程设计成有向图的形式，根据节点的输出判断下一个节点是谁。比如判别节点结果为 yes 就走生成节点，为 no 就走向结束。用 LangGraph 可以比较方便地构建 Self-RAG 流程（课程将在实战中实际使用）。

## 实测：一个三关卡的 Self-RAG 微缩状态机

判别用 LLM，本机没有模型环境，但**关卡的路由逻辑**是纯逻辑，可以完整实现并验证。下面的程序用真实 BM25 检索加三个玩具判别规则（显式声明：规则代行 LLM 判别提示词的职责），跑三类问题，覆盖 Self-RAG 的全部行为模式：直通、触发改写重试、诚实拒答。

```python
# -*- coding: utf-8 -*-
"""Mini Self-RAG state machine (stdlib, Python 3.7).

Three gates from the lesson, wired as a LangGraph-style routing loop:
  gate1 relevance    : is a retrieved chunk related to the question?
  gate2 faithfulness : is the answer supported by the context?
  gate3 usefulness   : does the answer address the question?
Retrieval is REAL BM25 (same as lesson 9-3). The gate verdicts here are
EXPLICIT toy rules standing in for the LLM judge prompts (declared); the
query-enhancement retry on gate1 failure is REAL (retrieves with a
rewritten variant). Refusal is the honest terminal state.
"""
import math

K = 1.5
B = 0.75
MAX_ITERS = 2
GT_NOTE = u"不知道，请咨询HR"

CHUNKS = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
]


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_search(query, chunks, top_n=1):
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
    return scored[:top_n]


# ---- toy judges standing in for LLM gate prompts (declared) ----
KEY_HINTS = {
    u"旷工怎么处理": u"旷工",
    u"出差补贴怎么补": u"补助",
    u"食堂几点开饭": u"食堂",
}
REWRITE = {u"出差补贴怎么补": u"出差补助有哪些？"}  # enhancement strategy


def gate1_relevance(question, chunk, score):
    """Is the retrieved chunk related to the question? (toy rule)
    Requires a positive retrieval signal - a zero-score pick is arbitrary."""
    key = KEY_HINTS[question]
    ok = score > 0 and key in chunk
    return ok, u"score={:.4f}, chunk {} 关键词 '{}'".format(
        score, u"含" if key in chunk else u"不含", key)


def stub_generate(question, chunk):
    """STUB generation (declared): extractive answer or honest refusal."""
    key = KEY_HINTS[question]
    if key in chunk:
        return u"根据制度资料：" + chunk
    return GT_NOTE


def gate2_faithfulness(answer, context):
    """Is the answer supported by the context? Extractive stub: by construction."""
    return u"根据制度资料：" in answer and u"。" in answer


def gate3_usefulness(question, answer):
    """Does the answer address the question? (toy rule)"""
    return KEY_HINTS[question] in answer


def self_rag(question):
    trace = []
    used = question
    for it in range(1, MAX_ITERS + 1):
        trace.append(u"[iter {}] retrieve with query='{}'".format(it, used))
        score, chunk = bm25_search(used, CHUNKS)[0]
        ok1, why1 = gate1_relevance(question, chunk, score)
        trace.append(u"[gate1 relevance] {} -> {}".format(why1, "PASS" if ok1 else "FAIL"))
        if not ok1:
            if it < MAX_ITERS and question in REWRITE:
                used = REWRITE[question]   # query-enhancement strategy
                continue
            trace.append(u"[terminal] " + GT_NOTE)
            return GT_NOTE, trace
        ans = stub_generate(question, chunk)
        g2 = gate2_faithfulness(ans, chunk)
        trace.append(u"[generate] {} ; [gate2 faithfulness] {}".format(
            ans, "PASS" if g2 else "FAIL"))
        if not g2:
            trace.append(u"[terminal] regenerations exhausted -> " + GT_NOTE)
            return GT_NOTE, trace
        g3 = gate3_usefulness(question, ans)
        trace.append(u"[gate3 usefulness] {}".format("PASS" if g3 else "FAIL"))
        if g3:
            trace.append(u"[terminal] answer accepted")
            return ans, trace
        if it < MAX_ITERS:
            used = question  # would switch strategy here
            continue
        trace.append(u"[terminal] " + GT_NOTE)
        return GT_NOTE, trace
    return GT_NOTE, trace


if __name__ == u"__main__":
    for q in (u"旷工怎么处理", u"出差补贴怎么补", u"食堂几点开饭"):
        ans, trace = self_rag(q)
        print("=== question: {} ===".format(q))
        for line in trace:
            print("  {}".format(line))
        print("  => answer: {}".format(ans))
        print()
```

本机 Python 3.7.4 实测输出：

```text
=== question: 旷工怎么处理 ===
  [iter 1] retrieve with query='旷工怎么处理'
  [gate1 relevance] score=0.6843, chunk 含 关键词 '旷工' -> PASS
  [generate] 根据制度资料：员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。 ; [gate2 faithfulness] PASS
  [gate3 usefulness] PASS
  [terminal] answer accepted
  => answer: 根据制度资料：员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。

=== question: 出差补贴怎么补 ===
  [iter 1] retrieve with query='出差补贴怎么补'
  [gate1 relevance] score=0.0000, chunk 含 关键词 '补助' -> FAIL
  [iter 2] retrieve with query='出差补助有哪些？'
  [gate1 relevance] score=0.7022, chunk 含 关键词 '补助' -> PASS
  [generate] 根据制度资料：差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。 ; [gate2 faithfulness] PASS
  [gate3 usefulness] PASS
  [terminal] answer accepted
  => answer: 根据制度资料：差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。

=== question: 食堂几点开饭 ===
  [iter 1] retrieve with query='食堂几点开饭'
  [gate1 relevance] score=0.0000, chunk 不含 关键词 '食堂' -> FAIL
  [terminal] 不知道，请咨询HR
  => answer: 不知道，请咨询HR
```

三条路径正好覆盖 Self-RAG 的全部行为模式。**路径一（旷工）直通**：检索有信号、三关全过，一轮就接受答案。**路径二（出差补贴）触发了关卡 1 的增强重试**：第一轮检索得分 0.0000，虽然随机选中的 chunk 碰巧含「补助」，关卡 1 仍然判 FAIL，因为**判别必须基于检索信号，不能被运气的随机命中骗过**；随后系统执行查询增强策略（问题改写为「出差补助有哪些？」），第二轮以 0.7022 的真实信号通过全部关卡，答案被接受——这就是「都不相关就采用查询增强策略再检索」的动态路由。**路径三（食堂开饭）诚实拒答**：知识库里根本没有相关内容，改写策略也无从谈起，关卡 1 连续失败后终止于「不知道，请咨询HR」，与第 7-5 篇提示词的兜底设计一脉相承。**判别失败不是系统的失败，敢于说「不知道」才是 Self-RAG 的底线价值**：它宁可交出诚实的空白，也不交出自信的幻觉。

## 小结

- 传统流程中评估站在生成之后、流程之外；Self-RAG 把判别嵌入 RAG 流程内的每个步骤，实时知道结果好坏并动态选择策略。
- 三个判别关卡：文档相关性（检索后、生成前，失败则查询增强再检索）、答案忠实性（生成后，失败则多次生成尝试）、答案可用性（失败则告知不能回答或换策略迭代）。
- 三关卡与 Ragas 评估指标一一对应、思路同源：Ragas 用于离线批量评估，Self-RAG 用于在线实时把关，同一件武器的两种用法。
- 判别同样靠 LLM 能力与判别提示词；实现上简单场景用 if/else，完整形态用 LangGraph 把流程建成有向图，节点即步骤、边由判别结果决定。
- 实测微缩状态机覆盖三种行为：直通、关卡 1 失败触发改写重试、诚实拒答，判别基于检索信号而非运气，拒答是底线而非缺陷。
- Self-RAG 的本质：给每个模块装上「好坏标准」，坏就换策略重试，步骤准确性的提升累积为整个 RAG 系统准确性的提升。

---
disableNunjucks: true
title: "基于Agent的多文档RAG Router"
date: 2026-11-29 13:08:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 基于Agent的多文档RAG Router

ReAct 的思维模式（11-3）已经就位，这一节把它对准一个真实的工程痛点：当一个 RAG 系统背后站着多个互不相关的知识库，用户的问题该去哪个库检索？答案是在检索之前加一个 Router（路由）：先分析问题的属性，再把问题分流到对应的知识库。本节讲清 Router 为什么值得做、架构长什么样、以及怎么用 ReAct 的思路把「不同 RAG 知识库」变成 Agent 手里的工具。

## 多知识库场景的两大痛点

RAG 的知识库可能涉及多个独立的不同类型知识。这门课已经建好了两个：基于文本数据的制度问答 RAG（第 7 章），和基于知识图谱的金融智库 RAG（第 10 章）。真实系统里文档类型往往还不止两种。

如果对每个用户问题都在**全部**知识库上做检索，会同时踩中两个坑：

- **检索到不相关信息的风险增大**。制度类文本混进金融问题的上下文，大模型可能被无关条文带偏；上下文的槽位是有限的（k=3 就是 3 块），无关内容占一个坑，相关内容就少一个坑。
- **多余的检索**。金融相关问题去制度库里检索，注定一无所获，这一轮检索从发生的那一刻起就是浪费，既浪费算力，也拉长响应时间。

解决办法朴素而有效：只要检索与问题领域一致的知识库就够了。金融相关的问题没有必要在制度知识库中检索，制度问题也没有必要去翻金融事件。于是问题变成：**谁来分析问题、谁来决定检索哪个库？**

## Router 的架构：一个菱形决策点

```mermaid
flowchart LR
    Q["query 用户问题"] --> R{"router 路由"}
    R --> D1["Doc1-RAG 检索模块"]
    R --> D2["Doc2-RAG 检索模块"]
    R --> D3["Doc3-RAG 检索模块"]
```

Router 对问题进行分析，根据问题的属性决定它需要检索的知识库是哪一个。这一个菱形决策点带来两个直接收益：检索更有针对性（每个问题只进与自己领域一致的库），整体效率更高（不必要的检索不再发生）。剩下的问题是菱形里的判断逻辑怎么写，靠规则还是靠分类器？这一章的答案是靠大语言模型，并且用 ReAct 的方式来组织。

## 基于 ReAct 实现：不同 RAG 知识库作为工具

实现的核心还是提示词，但思路要先转个弯：**把每一种 RAG 当作 Agent 的一个文档检索工具**。课程场景里提供两种工具，一种是制度问答 RAG，一种是金融智库 RAG，分别给出各自的说明。这样「选择知识库」就被翻译成了「选择工具」，恰好是 11-2 讲过的 Agent 工具使用能力。

提示词的开头是角色与任务说明（来源：课程 PPT）：

```text
你是一名问题分类专家，需要对下面的问题进行分类，类别3种
- “公司规章制度”
- “金融”
- “其他”
请根据分类结果来调用以下工具：
```

也就是说，ReAct 在这个场景里的任务描述是：先对给定的问题进行分类（三类之一），再根据分类结果去调用工具。工具部分沿用 11-3 的 ReAct 格式：

```text
Thought: you should always think about what to do
Action: Call the action, should be one of [get_guizha, get_finance]
Action Input: the input to the action
Observation: the result of the action
...
Final Answer: the final answer to the original input question
```

两个工具的定义照 11-2 的要求写：`get_guizha` 用于调用「公司规章制度」相关的 API，`get_finance` 用于调用「金融」相关的 API，各自配上功能描述与细节说明。前面反复强调过的原则在这里同样成立：只有对工具功能和细节的描述足够充分，大语言模型才能了解工具的用处，根据实际情况选对要调用的那个；这些描述正是 ReAct 流程中 Action 需要的信息。

至此，整套机制环环相扣：问题分类专家的提示词把「路由决策」交给大模型，ReAct 格式把决策变成一次可解析的 Action，工具机制把 Action 落到对应的 RAG 流水线上。所谓基于 Agent 的多文档 RAG Router，就是把 11-3 的循环原封不动地接到了 11-2 的工具体系上。

## 实测：路由的价值量化

「路由」听上去像直觉，实际收益可以量化。下面用纯标准库做一组对照实验（本机 Python 3.7.4 实测）：两个迷你知识库按课程风格构造（制度库三条考勤差旅条文，金融库三条企业事件，均声明为样例数据）；BM25 打分是真实算术（沿用 9-3 篇的字符二元组实现），分别测「金融问题进金融库」「金融问题进制度库」「金融问题进合并库」三种检索方式；路由分类声明为课程提示词的输出（三类问题的分类结果），分发逻辑真实执行：

```python
# -*- coding: utf-8 -*-
"""RAG Router value check, lesson 11-4 (stdlib, Python 3.7.4).

The lesson's argument for a router: with several unrelated knowledge
bases, retrieving EVERYTHING for every query (a) risks pulling unrelated
chunks into the context and (b) wastes retrieval that cannot help.

Reproduction:
- two mini KBs in the course style: 制度 KB (attendance/travel rules)
  and 金融 KB (corporate events);
- REAL BM25 scoring of a finance question over: the finance KB alone,
  the 制度 KB alone, and the merged KB (retrieve-all);
- top-k composition shows the waste of retrieve-all;
- the router decision itself is the DECLARED classification of the
  lesson's ReAct prompt (问题分类专家 -> get_guizha / get_finance / other),
  the dispatch is REAL.
"""
import math

K1, B = 1.5, 0.75

Zhidu_KB = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
    u"考勤规定：工作日九点打卡，迟到三次计一次旷工。",
]
Finance_KB = [
    u"企业转型：格力电器2020年5月发布转型公告，布局装备制造。",
    u"股权质押：格力电器2020年5月25日质押1100万股。",
    u"裁员事件：科大讯飞2019年发生组织调整裁员。",
]


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_scores(query, chunks):
    """REAL BM25 over char bigrams."""
    docs = [bigrams(c) for c in chunks]
    N = len(docs)
    lengths = [len(d) for d in docs]
    mean_len = sum(lengths) / float(N)
    df = {}
    for d in docs:
        for t in set(d):
            df[t] = df.get(t, 0) + 1
    qt = set(bigrams(query))
    scores = []
    for i, d in enumerate(docs):
        s = 0.0
        for t in qt:
            tf = d.count(t)
            if tf == 0:
                continue
            idf = math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5))
            norm = K1 * (1 - B + B * lengths[i] / mean_len)
            s += (tf * (K1 + 1)) / (tf + norm) * idf
        scores.append((s, i))
    return scores


def show(tag, query, chunks):
    scores = bm25_scores(query, chunks)
    ranked = sorted(scores, reverse=True)
    print("-- {} (BM25 REAL)".format(tag))
    for s, i in ranked:
        print("   chunk{} score={:.3f}  {}".format(i + 1, s, chunks[i][:18] + u"..."))
    return ranked


# DECLARED: outputs of the lesson's 问题分类专家 prompt (3 categories)
DECLARED_CLASS = {
    u"总结一下哪些公司进行了企业转型": u"get_finance",
    u"年假有几天": u"get_guizha",
    u"感冒如何治疗": u"other",
}
TOOL_KB = {u"get_guizha": u"制度 KB", u"get_finance": u"金融 KB",
           u"other": u"无（直接回答不能处理）"}


def route(query):
    """DECLARED classification; dispatch REAL."""
    tool = DECLARED_CLASS[query]
    print("   问题分类专家(声明): {} -> {} -> {}".format(query, tool, TOOL_KB[tool]))


if __name__ == u"__main__":
    q_fin = u"总结一下哪些公司进行了企业转型"
    print("== finance question: {}".format(q_fin))

    ranked_fin = show("finance KB alone", q_fin, Finance_KB)
    print()
    ranked_zd = show("制度 KB alone (same finance question)", q_fin, Zhidu_KB)
    print()
    merged = Finance_KB + Zhidu_KB
    ranked_all = show("merged KB (retrieve-all, k=3)", q_fin, merged)
    top3 = [merged[i] for _, i in ranked_all[:3]]
    relevant = sum(1 for c in top3 if u"转型" in c)
    print("   top-3 composition: {} relevant finance chunks + {} irrelevant 制度 chunks".format(
        relevant, 3 - relevant))

    print()
    q_zd = u"年假有几天"
    print("== 制度 question: {}".format(q_zd))
    ranked = show("金融 KB alone (same 制度 question)", q_zd, Finance_KB)
    total = sum(s for s, _ in ranked)
    print("   total score over the whole wrong KB = {:.3f} -> retrieval cannot help".format(total))

    print()
    print("== router dispatch (classification DECLARED, dispatch REAL)")
    route(q_fin)
    route(q_zd)
    route(u"感冒如何治疗")
```

实测输出：

```text
== finance question: 总结一下哪些公司进行了企业转型
-- finance KB alone (BM25 REAL)
   chunk1 score=3.216  企业转型：格力电器2020年5月发布...
   chunk3 score=0.000  裁员事件：科大讯飞2019年发生组织...
   chunk2 score=0.000  股权质押：格力电器2020年5月25...

-- 制度 KB alone (same finance question) (BM25 REAL)
   chunk3 score=0.000  考勤规定：工作日九点打卡，迟到三次计...
   chunk2 score=0.000  差旅标准：高铁二等座实报实销，住宿限...
   chunk1 score=0.000  员工手册：年假五天，病假需要医院证明...

-- merged KB (retrieve-all, k=3) (BM25 REAL)
   chunk1 score=5.233  企业转型：格力电器2020年5月发布...
   chunk6 score=0.000  考勤规定：工作日九点打卡，迟到三次计...
   chunk5 score=0.000  差旅标准：高铁二等座实报实销，住宿限...
   chunk4 score=0.000  员工手册：年假五天，病假需要医院证明...
   chunk3 score=0.000  裁员事件：科大讯飞2019年发生组织...
   chunk2 score=0.000  股权质押：格力电器2020年5月25...
   top-3 composition: 1 relevant finance chunks + 2 irrelevant 制度 chunks

== 制度 question: 年假有几天
-- 金融 KB alone (same 制度 question) (BM25 REAL)
   chunk3 score=0.000  裁员事件：科大讯飞2019年发生组织...
   chunk2 score=0.000  股权质押：格力电器2020年5月25...
   chunk1 score=0.000  企业转型：格力电器2020年5月发布...
   total score over the whole wrong KB = 0.000 -> retrieval cannot help

== router dispatch (classification DECLARED, dispatch REAL)
   问题分类专家(声明): 总结一下哪些公司进行了企业转型 -> get_finance -> 金融 KB
   问题分类专家(声明): 年假有几天 -> get_guizha -> 制度 KB
   问题分类专家(声明): 感冒如何治疗 -> other -> 无（直接回答不能处理）
```

数字把两大痛点讲得很具体。**多余的检索真实存在**：金融问题「总结一下哪些公司进行了企业转型」在制度库上的三个 chunk 得分全为 0.000，这一轮检索注定一无所获；反向同理，「年假有几天」在整个金融库上的总分是 0.000。**不相关信息的风险真实存在**：合并库检索时，top-3 里只有 1 个相关 chunk，另外 2 个槽位被零分制度条文占走，送进提示词的上下文有三分之二是噪声。还有个反直觉的细节值得咀嚼：合并库检索时相关 chunk 的得分反而从 3.216 涨到 5.233，因为语料总数 N 变大使 IDF 变大，但**得分变高不等于检索变好**，槽位被无关内容占据的问题丝毫没有缓解。路由的分发结果则三类各归其位：企业转型进金融库、年假进制度库、感冒这类「其他」问题两个库都不进，直接回答不能处理。

## 小结

- 多知识库下全库检索的两大痛点：不相关内容进入上下文的风险增大（占槽位），以及注定无获的多余检索（浪费算力与响应时间）。
- RAG Router 的架构是一个菱形决策点：query 进来，按问题属性决定检索哪一种知识库，检索更有针对性、效率更高。
- 实现思路：把不同 RAG 知识库封装成 Agent 的文档检索工具（`get_guizha`/`get_finance`），提示词以「问题分类专家」开场，类别三种（公司规章制度、金融、其他），ReAct 格式负责把分类决策变成可解析、可执行的 Action。
- 实测量化：金融问题在制度库零分（多余检索）、合并库 top-3 有 2 个无关块占坑（不相关信息风险）、路由三类问题各归其位；BM25 打分为真实算术，分类输出声明为课程提示词的模拟结果。
- 工具描述的充分性决定路由的准确性，这条 11-2 的原则在 Router 场景同样成立。

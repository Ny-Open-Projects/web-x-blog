# RAG 评估三大标准：上下文相关性、忠实性与答案相关性

评估要有尺子。上一篇说 RAG 评估是迭代的方向盘，这一篇先把尺子造出来。把 RAG 流程简化到极致就是三样东西：**一个问题、一个上下文、一个答案**——用户提出问题，据此检索上下文，大语言模型结合上下文生成答案。RAG 评估的本质，就是衡量这三者两两之间的相关程度。由此得到三大评估标准：上下文相关性（Context Relevance）、忠实性（Faithfulness）、答案相关性（Answer Relevance）。

## 三个元素，三条边，三把尺子

三个元素两两相连构成一个三角形，每条边对应一个评估标准：

```mermaid
graph LR
    Q["问题 Query"] -->|"标准1 上下文相关性"| C["上下文 Context"]
    C -->|"标准2 忠实性"| A["答案 Answer"]
    A -->|"标准3 答案相关性"| Q
```

| 标准 | 衡量的边 | 回答的问题 | 失败时的表现 |
|---|---|---|---|
| 上下文相关性 | 问题 ↔ 上下文 | 检索到的上下文是否可靠 | 检索跑偏，模型拿不到关键信息 |
| 忠实性 | 上下文 ↔ 答案 | 答案是否依据上下文 | 模型幻觉，编造上下文里没有的内容 |
| 答案相关性 | 答案 ↔ 问题 | 答案是否直接回应了提问 | 答非所问、遗漏或冗余 |

三条尺子缺一不可，后面的实测会证明这一点：有的答案能通过其中两条却在第三条上翻车。

## 标准 1：上下文相关性——检索的可靠性

**定义：系统检索到的上下文是否紧密围绕用户的问题展开，是否包含了解答这个问题所需的关键信息。**换句话说，这个指标评估的是上下文的可靠性，它坐在"问题 → 上下文"这条边上，管的是检索环节。

用课程里的例子看差别。问题是"苹果公司是什么时候成立的？"：

- **Context 1**："苹果公司由史蒂夫·乔布斯和史蒂夫·沃兹尼亚克于1976年创立"——直接包含成立时间，相关；
- **Context 2**："苹果公司发布了iPhone"——句子本身没错，但对回答"成立时间"没有提供任何有价值的信息，不相关。

不相关的上下文是 RAG 失败的第一现场：模型再强，也答不出资料里没有的东西。第 7-6 篇实测演示里统计的"检索命中率"，本质上就是这条标准的量化雏形。

## 标准 2：忠实性——不许胡说八道

**定义：生成的答案与给定的上下文是否存在事实的一致性——答案能不能从上下文信息中推断出来，而不是胡说八道。**它坐在"上下文 → 答案"这条边上，管的是生成环节，是幻觉（hallucination）的直接对立面。

课程示例中，上下文是"苹果公司由史蒂夫·乔布斯和史蒂夫·沃兹尼亚克于1976年创立"，答案"苹果公司成立于1976年"——"成立于1976年"这个事实在上下文中有明确依据，满足忠实性。假如模型回答"苹果公司成立于1975年"，或者编一个上下文里没有的创始人，忠实性即告失败。注意一个微妙之处：**忠实性不要求答案一字不差地复述上下文**，只要事实可从上下文推断即可。第 7-5 篇提示词模板里那句"如果上下文没有相关信息，请直接回答不知道"就是工程上对忠实性的主动保护。

## 标准 3：答案相关性——答其所问

**定义：答案是否直接回答了用户提出的问题。**它坐在"答案 → 问题"这条边上，同时还要考虑两点：回答是否**完整**（有没有遗漏要点）、有没有包含**不相关的冗余信息**。

课程示例中，问题是"苹果公司是什么时候成立的？"：

- **Answer 1**："苹果公司成立于1976年"——直接给出时间，相关；
- **Answer 2**："苹果公司是一家科技公司"——这句话本身是真的，也可能忠实于上下文，但它没有回答"什么时候"，答非所问，不相关。

Answer 2 是理解"为什么需要三条标准"的钥匙。

## 三条尺子为什么缺一不可：实测一个玩具裁判

三条标准各自拦截不同类型的失败。下面的纯标准库程序把课程的三组示例做成一个"玩具规则裁判"，每条标准用一条显式规则实现（数字事实提取、关键词匹配——**声明：这是演示判别机制的玩具实现，真正的语义判断需要人工或大模型**），用真实计算验证三条标准的判别力：

```python
# -*- coding: utf-8 -*-
"""Toy rule-based judge for the three RAG evaluation standards (stdlib, 3.7).

Uses the lesson's own examples. Each standard is implemented as a simple
EXPLICIT rule so readers can see the mechanics; real semantic judgement
needs a human or an LLM judge (that is what Ragas automates).
All verdicts below are computed by this script, not hand-written.
"""
CASE = {
    u"query": u"苹果公司是什么时候成立的？",
    u"context_good": u"苹果公司由史蒂夫·乔布斯和史蒂夫·沃兹尼亚克于1976年创立",
    u"context_bad": u"苹果公司发布了iPhone",
    u"answer_good": u"苹果公司成立于1976年",
    u"answer_bad": u"苹果公司是一家科技公司",
}

# 标准 1 上下文相关性：问题问"成立"，上下文必须包含"成立/创立"语义
RELEVANCE_KEYWORDS = [u"成立", u"创立"]


def context_relevant(ctx):
    return any(k in ctx for k in RELEVANCE_KEYWORDS)


# 标准 2 忠实性：答案中的每个数字事实都必须能在上下文中找到依据
import re


def numeric_claims(text):
    return re.findall(u"[0-9]{4}", text)


def faithful(answer, ctx):
    claims = numeric_claims(answer)
    return all(c in ctx for c in claims), claims


# 标准 3 答案相关性：时间类问题的答案必须直接给出年份
def answers_time_question(query):
    return u"什么时候" in query or u"哪一年" in query


def answer_relevant(query, answer):
    if answers_time_question(query):
        return len(numeric_claims(answer)) > 0
    return True


if __name__ == u"__main__":
    c = CASE
    print("query: {}".format(c[u"query"]))
    print("== standard 1: context relevance ==")
    for name in (u"context_good", u"context_bad"):
        ctx = c[name]
        print("  {:<12} relevant = {}".format(name, context_relevant(ctx)))
    print("== standard 2: faithfulness (answer vs context_good) ==")
    for name in (u"answer_good", u"answer_bad"):
        ok, claims = faithful(c[name], c[u"context_good"])
        print("  {:<11} claims={} faithful = {}".format(name, claims, ok))
    print("== standard 3: answer relevance ==")
    for name in (u"answer_good", u"answer_bad"):
        print("  {:<11} relevant = {}".format(name, answer_relevant(c[u"query"], c[name])))
```

本机 Python 3.7.4 实测输出：

```text
query: 苹果公司是什么时候成立的？
== standard 1: context relevance ==
  context_good relevant = True
  context_bad  relevant = False
== standard 2: faithfulness (answer vs context_good) ==
  answer_good claims=['1976'] faithful = True
  answer_bad  claims=[] faithful = True
== standard 3: answer relevance ==
  answer_good relevant = True
  answer_bad  relevant = False
```

输出里藏着本篇最重要的一课，看标准 2 那两行：**answer_bad（"苹果公司是一家科技公司"）的忠实性判定是 True**——因为它没有提出任何数字声明，"没有胡说八道"，规则上的忠实成立。但它在标准 3 上被判 False。这个组合精确复现了前文的论断：**忠实但答非所问的回答是真实存在的失败模式，任何单一标准都抓不全**。上下文相关性拦住"检索跑偏"，忠实性拦住"幻觉编造"，答案相关性拦住"答非所问"——三条尺子合起来，才能完整描述一个 RAG 答案的质量。

## 谁来打分：人工评估与 LLM 评估

标准有了，谁来执行？课程给出两条路径：

| 评估方式 | 优点 | 代价 |
|---|---|---|
| 人工评估 | 判断相关性需要语义理解，**人工更准确** | **更耗时，成本高**，难规模化 |
| 大语言模型评估 | LLM 本身有很强的语义理解能力，可自动化、可规模化 | 需要设计可靠的评估提示词，自身也可能出错 |

判断"这个上下文是否围绕问题展开""这个答案是否直接回应了提问"，都离不开语义理解——这正是人最擅长也最贵的部分。而大语言模型恰好具备很强的语义理解能力，所以现在有很多评估工作直接借助大语言模型来完成：**用 LLM 给 LLM 系统打分**。这个思路的工程化产物，就是下一篇的主角——自动化 RAG 评估框架 Ragas。

## 小结

- RAG 评估的底层模型是三元组：问题、上下文、答案；三大标准对应三者两两之间的相关程度。
- 上下文相关性（问题↔上下文）评估检索可靠性：上下文要围绕问题展开、含关键信息；不相关的上下文（如用"发布 iPhone"回答"何时成立"）是 RAG 失败第一现场。
- 忠实性（上下文↔答案）评估事实一致性：答案必须可从上下文推断出来，不胡说八道；这是幻觉的对立面。
- 答案相关性（答案↔问题）要求直接回应提问，兼顾完整性与不冗余；实测证明"忠实但答非所问"的失败只有这条标准能抓住。
- 评估需要语义理解：人工评估更准但耗时昂贵，LLM 评估可自动化规模化——这正是 Ragas 框架的出发点。

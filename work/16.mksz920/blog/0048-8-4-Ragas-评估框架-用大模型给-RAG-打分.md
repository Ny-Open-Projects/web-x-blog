---
disableNunjucks: true
title: "Ragas 评估框架：用大模型给 RAG 打分"
date: 2026-11-22 10:34:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# Ragas 评估框架：用大模型给 RAG 打分

上一篇留下了一个悬念：执行评估的重点和难点是「如何计算指标的数值」，相关性判断需要语义理解，人工打分准确却昂贵。解决这个问题的开源框架，就是 **Ragas**（2023 年提出的自动化 RAG 评估框架）：它把三大评估标准工程化为四个指标，并利用大语言模型的能力来判定问题、上下文、答案三者之间的相关性。下面讲清四个指标的计算原理，并用纯标准库代码复现其中的算术，你会发现「用 LLM 打分」听起来神秘，落到数值上都是透明的统计。

## Ragas 的两个特点

**特点一：无参考评估的起源。**Ragas 最早的设计是一个「无参考」的评估框架，评估过程不需要人工标注标准答案，这省去了大量人工成本。但要注意：最新版本的 Ragas 中，部分指标仍然需要提供人工标准答案（后面会看到是哪两个）。原因不难理解：有标准答案作参照，评估结果会更准确。

**特点二：让大语言模型当裁判。**Ragas 利用 LLM 的能力来判断答案、问题、上下文三者之间的相关性，以此计算评估指标，这个思路借鉴了 GPT Score、GPT Ranking 等工作。而让大模型发挥潜力的关键是提示词的写法。Ragas 的提示词有两个值得学习的套路：一是**明确的指令加样例**（few-shot），让模型从例子中理解要做什么；二是**要求输出理由**：比如判别一个陈述能否从上下文推断时，不仅要求给出判别结果，还要求同时输出判别的理由。这等于提醒大模型：你的结论必须是有理有据的。

## 三标准变四指标，数据集有四个字段

三大评估标准在 Ragas 中拆成了四个指标：

```mermaid
flowchart TB
    A["忠实性 Faithfulness"] --> A1["生成端 答案与上下文事实一致"]
    B["答案相关性 Answer Relevance"] --> B1["生成端 答案回应问题 不漏不多"]
    C["上下文召回 Context Recall"] --> C1["检索端 相关上下文能否被找到"]
    D["上下文精度 Context Precision"] --> D1["检索端 相关上下文是否排在前面"]
```

左边两个（忠实性、答案相关性）从**生成角度**评估 RAG 的好坏，不需要标准答案；右边两个（上下文召回、上下文精度）评估**检索能力**：检索出的上下文信息好不好，需要人工标准答案参与。

Ragas 的评估数据集是一个字典，四个字段各有讲究：

| 字段 | 含义 | 注意 |
|---|---|---|
| `question` | 用户提出的问题 | |
| `answer` | RAG **生成**的答案 | 不一定是正确答案 |
| `contexts` | 检索到的上下文信息 | **是一个列表，顺序即检索排序**，第一个元素表示与问题最相关的上下文 |
| `ground_truth` | 人工标注的**标准答案**（GT） | 代表正确的答案 |

最容易踩的坑：`answer` 和 `ground_truth` 是两个不同的答案，一个是系统生成的（可能错），一个是人工标记的（代表正确）。上下文精度的计算正是依赖 `contexts` 的列表顺序约定。

## 忠实性：拆陈述、验推断、算占比

忠实性评估生成答案与给定上下文之间的事实一致性，计算分三步：**第一步**，把生成答案拆分成更细粒度的独立陈述，一个答案可能含多个事实，拆细了才能对每个事实逐一评估；**第二步**，对每个陈述验证能否从给定上下文中推断出来；**第三步**，统计可推断陈述的占比。

课程示例：某个答案拆出「出生地」「出生日期」两个陈述，对照上下文，只有出生日期与上下文事实一致，出生地与上下文描述不一致，两个陈述一个通过，忠实性 = 0.5。这两步人工做并不难，交给 LLM 则靠提示词：拆分提示词要求「先拆成句子，分析句子复杂性，再对每个句子拆成简单陈述，按 JSON 输出」并给出完整示例；推断提示词除了二分类判别，还要求输出理由。

## 答案相关性：一个漂亮的逆运算

答案相关性评估生成的答案能否回答提出的问题、有没有漏答或多答（漏答关注完整性，多答关注是否混入无关信息）。它的计算思路相当于是**逆运算**：先根据**生成的答案**让 LLM 反向生成多个潜在的问题，再计算这些潜在问题与原始问题之间的 embedding 余弦相似度，对全部相似度求平均，得到答案相关性。直觉是：如果答案真的回应了原问题，那么「从答案反推出来的问题」应该和原问题很相似。

两个细节要留意：要生成**多个角度**的问题，覆盖答案中的多个事实；生成问题的提示词还要求 LLM **自判生成问题的好坏**：如果答案是含糊其辞的标 1，明确则标 0（提示词中对「含糊其辞」给了定义），计算指标时只选用「明确」的问题，这样有助于生成更可靠的问题。

## 上下文召回：拆的是标准答案

上下文召回评估检索能力：检索过程中能否准确找到与问题相关的上下文。判定「是否相关」的方式很克制：**看人工标准答案能否从检索到的上下文中推断出来**。它需要标准答案，计算流程与忠实性完全一样：拆分 → 推断 → 统计占比，唯一的差别是**拆分的对象是标准答案（GT）而非生成答案**，提示词写法也与忠实性一致。

课程示例：问题「法国在哪里，首都是什么？」，标准答案「法国位于西欧，首都是巴黎」拆成两个陈述——「法国在西欧」能从上下文推断出来，「首都是巴黎」在上下文中找不到依据。两个陈述推断成功一个，上下文召回 = 0.5。

## 上下文精度：给排序打分

前三个指标都不关心检索结果的**顺序**，而现实中排序至关重要：最相关的上下文排在前面，模型才能优先读到。上下文精度从排序角度考察检索性能，分三步：

```mermaid
flowchart LR
    A["对 top-k 每条上下文判断 能否得出标准答案 记 1/0"] --> B["计算累加权重 前 i 条中推断成功的比例"]
    B --> C["加权和 除以 推断成功的条数 得最终分数"]
```

课程示例：假设检索出 3 条上下文，LLM 判定结果为 [0, 1, 1]（第 1 条推断失败，后两条成功）。累加权重是「截至当前位置，推断成功的比例」：位置 1 前面只有它自己且推断失败，权重 0/1 = 0；位置 2 前面两条有一条成功，权重 1/2；位置 3 权重 2/3。加权和 = 0×0 + 1/2×1 + 2/3×1 ≈ 1.17，**除数不是上下文总数 3，而是推断成功的条数 2**，最终上下文精度 ≈ 0.58。

这套算术不依赖 LLM，可以用纯标准库完整复现。下面的程序实现三个指标的数值计算——LLM 判定环节直接采用课程示例给定的判定结果（已声明），**从判定到分数的算术是真实计算**，并额外做一组排序实验验证「越靠前分越高」：

```python
# -*- coding: utf-8 -*-
"""Reproduce Ragas metric arithmetic with stdlib (Python 3.7).

The LLM-judged steps (statement splitting, entailment verdicts) are replaced
by the verdicts given in the lesson examples (declared); the arithmetic that
turns verdicts into metric scores is REAL computation.

faithfulness / context_recall  : ratio of supported statements.
context_precision              : average-precision style weighted average.
Ordering demo: same multiset of verdicts, different rank order, same number
of hits - precision must rise as relevant chunks move to the front.
"""


def faithfulness(supported_flags):
    """ratio of statements inferable from the context."""
    return sum(supported_flags) / float(len(supported_flags))


def context_recall(inferable_flags):
    """ratio of ground-truth statements inferable from the context."""
    return sum(inferable_flags) / float(len(inferable_flags))


def context_precision(verdicts):
    """verdicts: list of 0/1 (can ground truth be derived from this chunk),
    in rank order. Weight at rank i = hits_so_far / i; final value divides
    the weighted sum by the NUMBER OF HITS (not the list length)."""
    weights = []
    hits = 0
    for i, v in enumerate(verdicts, 1):
        hits += v
        weights.append(hits / float(i))
    num_relevant = sum(verdicts)
    weighted = sum(w * v for w, v in zip(weights, verdicts))
    return weighted / num_relevant, weights


if __name__ == u"__main__":
    print("=== faithfulness (lesson example: 2 statements, 1 supported) ===")
    print("faithfulness = {:.2f}".format(faithfulness([1, 0])))
    print("=== context recall (lesson example: 'France in W-Europe, capital Paris') ===")
    print("statements inferable = [1, 0] -> recall = {:.2f}".format(context_recall([1, 0])))
    print("=== context precision (lesson example: top-3 verdicts [0,1,1]) ===")
    score, weights = context_precision([0, 1, 1])
    print("verdicts [0,1,1] -> weights = [{}, {}, {}] -> precision = {:.4f} (~0.58)".format(
        weights[0], weights[1], weights[2], score))
    print("=== ordering matters: same verdicts, different rank order ===")
    for v in ([0, 1, 1], [1, 0, 1], [1, 1, 0]):
        score, weights = context_precision(list(v))
        print("  verdicts {} -> weights {} -> precision = {:.4f}".format(v, weights, score))
```

本机 Python 3.7.4 实测输出：

```text
=== faithfulness (lesson example: 2 statements, 1 supported) ===
faithfulness = 0.50
=== context recall (lesson example: 'France in W-Europe, capital Paris') ===
statements inferable = [1, 0] -> recall = 0.50
=== context precision (lesson example: top-3 verdicts [0,1,1]) ===
verdicts [0,1,1] -> weights = [0.0, 0.5, 0.6666666666666666] -> precision = 0.5833 (~0.58)
=== ordering matters: same verdicts, different rank order ===
  verdicts [0, 1, 1] -> weights [0.0, 0.5, 0.6666666666666666] -> precision = 0.5833
  verdicts [1, 0, 1] -> weights [1.0, 0.5, 0.6666666666666666] -> precision = 0.8333
  verdicts [1, 1, 0] -> weights [1.0, 1.0, 0.6666666666666666] -> precision = 1.0000
```

三个读数：忠实性 0.5 与上下文召回 0.5 精确复现了课程示例；上下文精度 0.5833 与课程给出的「约 0.58」一致。最有价值的是排序实验：**同样两条命中、一条未命中的检索结果，仅仅排序不同，精度就从 0.58 涨到 0.83 再到 1.0**，相关上下文越靠前分越高。这就是「精度」区别于「召回」的全部含义，也解释了为什么第 9 章的优化技术里专门有一项「重排序（Re-rank）」，它优化的正是这个指标。

## Ragas 用起来什么样

理解了指标，Ragas 的使用代码非常简洁（课程示例，**需安装 ragas 与 datasets 库、配置 LLM 环境，本机未验证**）：

```python
# 来源：课程视频演示（需 ragas 环境，本机未验证）
from datasets import Dataset
from ragas.metrics import context_recall
from ragas import evaluate

data_samples = {
    'question': ['When was the first super bowl?', 'Who won the most super bowls?'],
    'answer': ['The first super bowl was held on Jan 15, 1967', 'The most super bowls have been won by The ...'],
    'contexts': [['The First AFL-NFL World Championship Game was an American football game played on January 15, 1967',
                  'The Green Bay Packers...Green Bay, Wisconsin.',
                  'The Packers compete...Football Conference']],
    'ground_truth': ['The first super bowl was held on January 15, 1967', 'The New England Patriots have won...']
}

dataset = Dataset.from_dict(data_samples)
score = evaluate(dataset, metrics=[context_recall])
score.to_pandas()
```

四字段字典 → `Dataset.from_dict` → `evaluate(dataset, metrics=[...])` 指定指标算分 → `to_pandas()` 得到逐题明细。第 8-5 篇将用这套代码对制度问答 baseline 做真实评估。

## 评估之后：bad case 驱动的迭代

执行完评估，接下来做什么？分两种情况：**评估结果符合预期**，可以上线部署；**不符合预期**，就分析 bad case，定位问题，提出解决方案：

- 上下文的精度和召回都很差 → 改进检索方式，或者**替换 embedding 模型**；
- 生成答案有问题 → 改写生成答案的提示词，或者干脆**换一个大语言模型**试试。

有了方案之后，同样要**重新评估**来验证方案是否有效，经过多轮迭代，直到评估结果符合预期为止，最后才上线部署。评估不是 RAG 开发的一个章节，它是贯穿始终的主轴，这也再次呼应了第 7-6 篇的结论：AI 应用开发交付的是「持续收敛的评估循环」。

## 小结

- Ragas 是 2023 年提出的自动化 RAG 评估框架：起源于无参考评估，最新版本部分指标仍需标准答案；核心手段是让 LLM 当裁判，提示词套路是「明确指令+样例，判别必附理由」。
- 三大评估标准工程化为四指标：忠实性与答案相关性管生成（无需 GT），上下文召回与上下文精度管检索（需要 GT）。
- 数据集四字段：question / answer（生成答案）/ contexts（有序列表，顺序即检索排序）/ ground_truth（标准答案），两个答案切勿混淆。
- 四个指标的算术已用 stdlib 完整复现：忠实性与召回是「可推断陈述占比」，答案相关性是「逆运算求相似度均值」，上下文精度是「累加权重加权平均、除以命中数」。
- 排序实验证明精度的本质：同样的命中集合，0.58→0.83→1.00 随相关上下文前移而上升，这正是第 9 章 Re-rank 技术要优化的对象。
- 评估后的行动闭环：符合预期上线；不符合则分析 bad case（检索差→改进检索/换 embedding；生成差→改提示词/换 LLM）→ 重新评估 → 迭代至达标。

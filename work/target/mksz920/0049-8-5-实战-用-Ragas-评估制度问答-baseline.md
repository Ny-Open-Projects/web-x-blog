---
disableNunjucks: true
title: "实战：用 Ragas 评估制度问答 baseline"
date: 2026-11-22 10:36:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战：用 Ragas 评估制度问答 baseline

标准（8-2）、步骤（8-3）、框架（8-4）都备齐了，接下来把三者组装成一次真实的评估：给第 7 章构建的制度问答 baseline 打分。流程完全按三步走，先重建一个能「交出上下文」的 RAG pipeline，再组装四字段评估数据集，最后用 Ragas 的 `evaluate` 算出四个指标并读出改进方向。

```mermaid
flowchart LR
    A["重建 RAG pipeline 返回上下文列表"] --> B["组装四字段数据集 人工考题+系统答卷"]
    B --> C["evaluate 四指标计算"]
    C --> D["to_pandas 逐题明细"]
    D --> E["行动清单 迭代方向"]
```

这张图是本次实战的路线图，下面按节展开。

## 评估前置：一个会「交出上下文」的 RAG pipeline

评估前先把 RAG pipeline 重新构建一遍，这次与第 7-5 篇的实现有一个关键差别：Ragas 的评估需要问题的上下文信息，所以 pipeline 除了返回生成的答案，**还必须把检索到的上下文列表一并返回**。

重建过程与 baseline 相同：导入 embedding 模型、大语言模型和 Chroma 相关的包；建立与 Chroma 向量数据库的连接，传入 embedding 函数，通过 `Chroma` 类加载之前建好的向量集合 `zhidu_db`（即知识库）。问答 pipeline 的逻辑是：给定问题 → 在知识库中检索 k 个相关文档（本次设 k=3）→ 把 k 个文档拼接成上下文 → 和问题一起填入提示词模板 → 输入大语言模型生成答案 → **同时把上下文信息列表返回**。提示词模板沿用 baseline 的防幻觉设计：

```python
# 来源：课程视频演示（6_rag_llm_eval_online.ipynb）
prompt_template = """
你是企业员工助手，熟悉公司考勤和报销标准等规章制度，需要根据提供的上下文信息context来回答员工的提问。\n
请直接回答问题，如果上下文信息context没有和问题相关的信息，请直接回答[不知道,请咨询HR] \n
问题：{question}
{context}
回答：
"""
```

## 第一步：准备「半成品」数据集

Ragas 的评估数据集有四个字段，来源分两半：**问题（question）和标准答案（ground_truth）需要手动提供**；**上下文（contexts）和生成答案（answer）由刚才构建的 RAG pipeline 生成**：这正是「半成品」的含义：评估数据集是「人工考题 + 系统答卷」的合成物。

课程给出的两道考题与标准答案：

| 问题（question） | 标准答案（ground_truth） |
|---|---|
| 伙食补助费标准是什么？ | 伙食补助费标准：西藏、青海、新疆 120元/人.天，其他省份 100元/人.天。 |
| 出差可以买意外保险吗？需要自己购买吗？ | 出差可以购买交通意外保险，由单位统一购买，不再重复购买。 |

两个问题刻意覆盖了不同制度主题（报销标准 / 出差保险），且都是员工真实会问的口语化问题。接着遍历问题列表，逐个输入 RAG pipeline，收集生成的答案与上下文信息列表（k=3），再把四部分放进字典、用 `Dataset.from_dict` 构建数据集：

```python
# 来源：课程视频演示（需 datasets/ragas 环境，本机未验证）
from datasets import Dataset
data = {
    "question": questions,        # 手动提供
    "answer": answers,            # pipeline 生成
    "contexts": contexts,         # pipeline 返回的上下文列表
    "ground_truth": ground_truths # 手动提供
}
dataset = Dataset.from_dict(data)
```

再次提醒 8-4 篇的那个坑：`answer` 是系统的答卷，`ground_truth` 是人工的参考答案，两者不能混淆。

## 第二步：指定指标与评估配置

指标选四个最常用的 Ragas 指标：忠实性（faithfulness）、答案相关度（answer_relevancy）、上下文召回（context_recall）、上下文精度（context_precision），恰好覆盖三大评估标准的全部管辖范围。

评估本身也要调用模型：Ragas 在计算指标时多次使用大语言模型（拆陈述、判推断、生成潜在问题），还使用 embedding 模型（算问题间相似度）。课程配置是评估用 LLM 与 RAG pipeline 同款（Qwen2-72B），embedding 与 pipeline 一致（BGE-M3）。有一个工程细节值得记住：**评估过程中要多次调用大语言模型，耗时可能比较久，所以通过配置文件加长超时时间**：课程用 `RunConfig(timeout=1200, log_tenacity=True)` 显式放宽了超时限制。

## 第三步：执行评估并读结果

一切就绪，一次调用完成评估：

```python
# 来源：课程视频演示（需 ragas + Qwen2-72B + BGE-M3 环境，本机未验证）
from ragas import evaluate
from ragas import RunConfig

eval_llm = QwenLLM()
embedding_model = RagEmbedding()
eval_embedding_fn = embedding_model.get_embedding_fun()
config = RunConfig(timeout=1200, log_tenacity=True)

result = evaluate(
    dataset=dataset,
    llm=eval_llm,
    embeddings=eval_embedding_fn,
    metrics=[
        context_precision,
        context_recall,
        faithfulness,
        answer_relevancy,
    ],
    raise_exceptions=True,
    run_config=config
)
df = result.to_pandas()
```

`evaluate` 传入评估数据集、评估用的大语言模型、embedding 函数、指标列表和配置信息；结果用 `to_pandas()` 转成表格——每一行是一道题，每一列是一个指标，逐题明细一目了然。

课程的评估结论值得原样体会：**问题 1（伙食补助费标准）检索出来的上下文信息质量很高**；**问题 2（出差意外保险）的忠实性稍差一些，答案相关性也稍微差一些**。注意读法：两个问题检索端都还行，差距出在生成端，这正是 8-1 篇说的「评估不仅打分，还指出方向」。

## 从逐题明细到行动清单

拿到逐题明细表后怎么行动？规则与 8-4 篇的 bad case 分析完全一致：检索端指标（召回、精度）弱就改进检索方式或换 embedding；生成端指标（忠实性、答案相关性）弱就改写提示词或换大模型。下面的纯标准库程序把这个「读表 → 行动」的规则自动化，输入的逐题分值**模拟**了课程演示中的定性发现（问题 1 全面达标，问题 2 生成端偏弱；真实运行需 ragas + Qwen2-72B + BGE-M3 环境，本机未验证；阈值 0.8 为演示设定的工程选择）：

```python
# -*- coding: utf-8 -*-
"""Read a Ragas result DataFrame row and emit an action plan (stdlib, 3.7).

The per-question metric values below are SIMULATED (declared): they mirror
the lesson's qualitative finding (question 1 strong; question 2 faithfulness
and answer relevancy weaker). A real run needs ragas + Qwen2-72B + BGE-M3
(lesson 8-5 does exactly that; not verifiable on this machine).
Thresholds are engineering choices, also declared.
"""
DF_ROWS = [
    {u"question": u"伙食补助费标准是什么？",
     u"faithfulness": 1.00, u"answer_relevancy": 0.92,
     u"context_recall": 1.00, u"context_precision": 1.00},
    {u"question": u"出差可以买意外保险吗？需要自己购买吗？",
     u"faithfulness": 0.60, u"answer_relevancy": 0.55,
     u"context_recall": 1.00, u"context_precision": 0.83},
]

THRESHOLDS = {u"faithfulness": 0.8, u"answer_relevancy": 0.8,
              u"context_recall": 0.8, u"context_precision": 0.8}


def action_plan(row):
    acts = []
    if (row[u"context_recall"] < THRESHOLDS[u"context_recall"]
            or row[u"context_precision"] < THRESHOLDS[u"context_precision"]):
        acts.append(u"检索端偏弱 -> 改进检索方式 / 替换 embedding 模型")
    if row[u"faithfulness"] < THRESHOLDS[u"faithfulness"]:
        acts.append(u"忠实性偏弱 -> 改写生成提示词 / 换大语言模型")
    if row[u"answer_relevancy"] < THRESHOLDS[u"answer_relevancy"]:
        acts.append(u"答案相关性偏弱 -> 改写生成提示词 / 换大语言模型")
    return acts if acts else [u"四项达标 -> 可以上线部署"]


if __name__ == u"__main__":
    print("=== per-question metrics (SIMULATED, mirrors lesson finding) ===")
    for row in DF_ROWS:
        print("  {} -> faith={} ans_rel={} ctx_recall={} ctx_precision={}".format(
            row[u"question"], row[u"faithfulness"], row[u"answer_relevancy"],
            row[u"context_recall"], row[u"context_precision"]))
    print("=== action plan ===")
    for row in DF_ROWS:
        print("  [{}]".format(row[u"question"]))
        for a in action_plan(row):
            print("    - {}".format(a))
```

本机 Python 3.7.4 实测输出：

```text
=== per-question metrics (SIMULATED, mirrors lesson finding) ===
  伙食补助费标准是什么？ -> faith=1.0 ans_rel=0.92 ctx_recall=1.0 ctx_precision=1.0
  出差可以买意外保险吗？需要自己购买吗？ -> faith=0.6 ans_rel=0.55 ctx_recall=1.0 ctx_precision=0.83
=== action plan ===
  [伙食补助费标准是什么？]
    - 四项达标 -> 可以上线部署
  [出差可以买意外保险吗？需要自己购买吗？]
    - 忠实性偏弱 -> 改写生成提示词 / 换大语言模型
    - 答案相关性偏弱 -> 改写生成提示词 / 换大语言模型
```

这份行动清单演示了评估闭环的最后一环：指标数值不再是抽象分数，而是**逐题、逐组件的行动指令**：问题 2 的两条建议都指向生成端，与课程「忠实性和答案相关性稍差」的定性结论一致。按 8-4 篇的闭环，下一步是改写提示词或换模型，然后重新评估、对比这四个数值是否上升，多轮迭代直到达标上线。

## 一个重要提醒：两道题远远不够

本次演示只问了两个问题，能跑通流程、读懂数值，但**不能证明系统达标**。实际项目中需要生成足够多的问题，覆盖用户提问的不同场景；而且这些问题可以借助大语言模型的能力自动生成——考勤、报销、休假、差旅各主题各来一批，评估的置信度才立得住。评估的公信力 = 数据集的覆盖度 × 指标的合理性，两半都不能省。

## 小结

- 用 Ragas 评估 RAG 的完整链路：重建返回上下文的 pipeline → 手动提供 question + ground_truth、pipeline 生成 answer + contexts → `Dataset.from_dict` 组装四字段数据集 → `evaluate` 算四指标 → `to_pandas` 得逐题明细。
- 评估数据集是「人工考题 + 系统答卷」的合成物：前两字段手动、后两字段自动。
- 评估器配置：评估 LLM 与 pipeline 同款（Qwen2-72B）、embedding 同款（BGE-M3）；评估多次调用 LLM 耗时久，`RunConfig(timeout=1200)` 加长超时。
- 课程实测结论：问题 1 上下文质量很高；问题 2 忠实性与答案相关性稍差——差距定位在生成端，改进方向是改写提示词或换模型。
- 实测的「读表→行动」程序把逐题分数转成行动指令；两道题只是演示，真实评估需要覆盖多场景的大规模问题集（可由 LLM 自动生成）。

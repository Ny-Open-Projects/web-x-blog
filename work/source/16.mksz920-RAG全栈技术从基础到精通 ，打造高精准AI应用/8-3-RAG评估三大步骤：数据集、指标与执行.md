# RAG 评估三大步骤：数据集、指标与执行

上一篇造好了三把尺子（上下文相关性、忠实性、答案相关性），但"有标准"不等于"能执行"。要完成一次真正的 RAG 系统评估，需要一个可操作的流程。本篇给出这个流程——评估的三大步骤：**构建评估数据集 → 确定评估指标 → 执行评估**。三步环环相扣：数据集回答"在哪个数据上评"，指标回答"用什么衡量"，执行回答"怎么算出数值"。

## 三步流程总览

```mermaid
flowchart LR
    A["第一步 构建评估数据集 问题+标准答案"] --> B["第二步 确定评估指标"]
    B --> C["第三步 执行评估"]
    C --> D["评估报告 指标数值"]
    D -.->|"迭代改进后 再评估"| A
```

注意虚线箭头：评估报告不是终点，它是迭代改进的输入——改进后再回到数据集上重新评估，这正是第 7-6 篇"开发-测试-开发-测试"循环的工程化形态。

## 第一步：构建评估数据集

第一个要回答的问题是：**在哪个数据上评估 RAG 系统？**答案是构造一个专门的评估数据集，通常由两部分组成：

- **提出的问题**：模拟真实用户会怎么问；
- **问题的标准答案**：判定系统回答好坏的参照物。

数据集的质量决定评估的上限。两方面的"质量"都要盯住：其一，**覆盖度**——问题应来自真实业务场景（制度问答助手就应收集员工真实会问的考勤、报销问题），第 7-6 篇已经提醒过，最初构建的测试数据未必覆盖实际所有应用场景，上线后要持续用运维数据补充；其二，**标准答案的正确性**——参照物错了，评分再精细也是在量错误的东西。

## 第二步：确定评估指标

数据有了，接下来确定**用什么指标衡量**。指标通常来自上一篇的三大评估标准，或者由一个标准衍生出多个指标。三把尺子各有明确的管辖范围：

| 评估标准 | 派生的指标方向 | 对应的流水线环节 |
|---|---|---|
| 上下文相关性 | 检索结果是否命中问题所需的关键信息 | 检索 |
| 忠实性 | 答案中的事实是否都能在上下文中找到依据 | 生成 |
| 答案相关性 | 答案是否包含标准答案的关键内容 | 检索+生成 |

选指标的要点是**与组件对齐**：想诊断检索就重点看上下文相关性，想诊断生成就看忠实性和答案相关性。指标不是越多越好，而是要能归因——第 8-1 篇的归因演示（检索失手 2 例、生成失手 1 例）就是靠指标分层实现的。

## 第三步：执行评估

前两步备好了"考卷"和"评分标准"，第三步开始考试。**执行评估的过程是：将测试数据集输入到 RAG 系统中，评估系统收集这些上下文信息和生成答案，然后计算指标的数值。**整个过程的重点（也是难点）在于**如何计算这些指标的数值**——上一篇说过，相关性判断需要语义理解，这正是人工评估贵、Ragas 框架（下一篇主角）用 LLM 自动化打分的原因。

## 三步连跑：一个最小评估流水线

把三步在代码里完整走一遍。下面的纯标准库程序把三步写得泾渭分明：Step 1 定义数据集（5 题，每题带标准答案关键事实）、Step 2 定义三个指标函数、Step 3 把数据集喂给一个桩 RAG（检索用确定性哈希向量算真实余弦相似度；生成为抽取式桩——直接引用检索到的资料，无检索命中时按第 7-5 篇模板回答"不知道，请咨询HR"），收集上下文与答案并计算指标：

```python
# -*- coding: utf-8 -*-
"""Run the three RAG evaluation steps end to end (stdlib only, Python 3.7).

Step 1 DATASET  : questions + ground-truth key fact per question.
Step 2 METRICS  : context relevance / faithfulness / answer relevance.
Step 3 EXECUTION: feed dataset into a STUB RAG (deterministic hash embedding
                  for retrieval, extractive answer generation), collect
                  context + answer, compute metrics, print report.
Retrieval maths is REAL; embedding and generation are declared stubs.
"""
import hashlib
import math

DIM = 256

# ---------- Step 1: build the evaluation dataset ----------
DATASET = [
    (u"年假有几天", u"五天"),
    (u"旷工怎么处理", u"三倍"),
    (u"住宿限额是多少", u"五百元"),
    (u"坐高铁能报销吗", u"实报实销"),
    (u"出差补贴怎么补", u"补助"),
]

KNOWLEDGE = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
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
    for doc in KNOWLEDGE:
        i = 0
        while i < len(doc):
            c = doc[i:i + chunk_size]
            store.append({u"text": c, u"vec": embed(c)})
            i += step
    return store


def retrieve(question, store, k=2):
    qv = embed(question)
    scored = sorted(((cosine(qv, it[u"vec"]), it[u"text"]) for it in store),
                    key=lambda p: p[0], reverse=True)
    return [t for _, t in scored[:k]]


# STUB generation: extractive - the answer quotes the retrieved context,
# or falls back to the baseline's "I don't know" line (lesson 7-5 template).
def generate(question, chunks):
    if not chunks:
        return u"不知道，请咨询HR"
    return u"根据制度资料：" + u"；".join(chunks)


# ---------- Step 2: define the metrics ----------
import re


def context_relevant(context, gt_key):
    return any(gt_key in c for c in context)


def answer_relevant(answer, gt_key):
    return gt_key in answer


def faithful(answer, context):
    claims = re.findall(u"[0-9]{4}|三倍|五天|五百元|一百元", answer)
    joined = u"".join(context)
    return all(c in joined for c in claims)


# ---------- Step 3: execute the evaluation ----------
def run_eval():
    kb = build_kb(20, 4)
    rows = []
    for q, gt in DATASET:
        ctx = retrieve(q, kb)
        ans = generate(q, ctx)
        rows.append({
            u"question": q, u"gt": gt, u"context": ctx, u"answer": ans,
            u"ctx_ok": context_relevant(ctx, gt),
            u"ans_ok": answer_relevant(ans, gt),
            u"faith": faithful(ans, ctx),
        })
    n = len(rows)
    print("=== per-question records ===")
    for r in rows:
        print("  {} ctx={} ans={} faithful={} | gt='{}'".format(
            r[u"question"], u"Y" if r[u"ctx_ok"] else u"N",
            u"Y" if r[u"ans_ok"] else u"N", u"Y" if r[u"faith"] else u"N", r[u"gt"]))
    ctx_rate = sum(1 for r in rows if r[u"ctx_ok"])
    ans_rate = sum(1 for r in rows if r[u"ans_ok"])
    faith_rate = sum(1 for r in rows if r[u"faith"])
    print("=== aggregate metrics ===")
    print("context relevance : {}/{}".format(ctx_rate, n))
    print("answer relevance  : {}/{}".format(ans_rate, n))
    print("faithfulness      : {}/{} (extractive stub: faithful by construction)".format(faith_rate, n))


if __name__ == u"__main__":
    run_eval()
```

本机 Python 3.7.4 实测输出：

```text
=== per-question records ===
  年假有几天 ctx=Y ans=Y faithful=Y | gt='五天'
  旷工怎么处理 ctx=Y ans=Y faithful=Y | gt='三倍'
  住宿限额是多少 ctx=Y ans=Y faithful=Y | gt='五百元'
  坐高铁能报销吗 ctx=Y ans=Y faithful=Y | gt='实报实销'
  出差补贴怎么补 ctx=N ans=N faithful=Y | gt='补助'
=== aggregate metrics ===
context relevance : 4/5
answer relevance  : 4/5
faithfulness      : 5/5 (extractive stub: faithful by construction)
```

这份报告至少有三处值得细读。**第一，指标分层归因清晰可见**："出差补贴怎么补"一题 ctx=N 且 ans=N——上下文里根本没有"补助"，答案自然答不出，失败根因在检索端（第 7-6 篇诊断过的同义词缺口），而不是生成端。**第二，忠实性 5/5 但"含金量"要打折扣**：抽取式生成的答案天然忠实于上下文（引用原文当然有依据），"不知道"的回答没有任何事实声明，按"所有声明须有依据"的规则也算忠实——所以报告里显式标注了"faithful by construction"。这提示我们：**忠实性满分不等于系统好**，真实 LLM 的自由生成才可能打破忠实性，那才是这个指标真正发挥作用的场景。**第三，整个评估过程是一个可重复的程序**：换一版分块参数、换一个 embedding 模型，重跑同一个脚本，指标数值直接对比——这就是"开发-测试-开发-测试"循环里"测试"一词的全部含义。真实的 Ragas 框架（下一篇）做的事与此完全同构，只是把"如何计算指标数值"交给 LLM 来判定语义层面的相关性。

## 小结

- RAG 评估三大步骤：构建评估数据集（问题+标准答案）→ 确定评估指标（源自三大标准，可衍生多个指标）→ 执行评估（数据集输入 RAG 系统，收集上下文与答案，计算指标数值）。
- 数据集质量决定评估上限：问题要覆盖真实业务场景，标准答案必须正确；上线后用运维数据持续补充覆盖度。
- 指标选择要与组件对齐：上下文相关性诊断检索，忠实性诊断生成幻觉，答案相关性诊断最终质量——分层才能归因。
- 执行评估的重点和难点都是"如何计算指标数值"：语义判断靠人工或 LLM，这正是自动化评估框架 Ragas 的用武之地。
- 实测最小评估流水线（5 题、三指标）：检索缺口沿流水线传导为答案失败，而抽取式生成的忠实性"天然满分"提醒我们——单一指标满分不代表系统好，要看指标组合与归因。

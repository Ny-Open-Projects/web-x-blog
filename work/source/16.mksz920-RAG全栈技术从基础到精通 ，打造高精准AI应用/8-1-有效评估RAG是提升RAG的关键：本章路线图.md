# 有效评估 RAG 是提升 RAG 的关键：本章路线图

上一章的结尾立下了一个flag：baseline 只是可测试的起点，提升要靠"评估-迭代"循环。第 8 章就把循环里最关键的那一环——**评估**——讲透。RAG 系统构建完成之后，如何判断它是否达到预期效果？这一章的核心论点是一句话：有效评估 RAG 是提升 RAG 的关键，评估不仅是判断项目好坏的标准，也是指出项目提升方向的指南针。

## 为什么评估是"关键"而不是"收尾"

第 7-6 篇讲过，AI 应用开发与传统软件开发的分水岭在不确定性：大模型生成有随机性、用户输入千变万化，开发一开始无法预知结果是否符合预期。对确定性系统，测试是收尾工序——对不确定性的系统，**评估是方向盘**：你说不出当前多好、差在哪一段，就不可能知道下一步该改检索、改分块还是改提示词。

没有评估的优化是盲人摸象。比如制度问答助手演示时表现不错，但如果 6 个测试问题里 3 个答案错了，其中 2 个的根因是检索没召回、1 个是模型没用好上下文——那正确的动作完全不同。评估做细到组件级，优化方向自然浮现。这一章就是要建立这套"量得出好坏、看得出方向"的能力。

## 评估的对象：流水线上每一个可测的输出

要评估，先看清评什么。回到 RAG 系统的工作流程，从用户输入到最终答案共五步：

```mermaid
flowchart LR
    A["用户输入 Prompt + Query"] --> B["执行 Query 检索"]
    B --> C[("知识源 Knowledge Sources")]
    C --> D["增强上下文 Enhanced Context"]
    D --> E["Prompt + Query + Context 送入 LLM 端点"]
    E --> F["生成响应 Generated Response"]
```

这条流水线上有三个天然的可测输出：**检索环节**召回的相关信息（用于增强上下文的那部分）质量如何；**上下文组装**是否把有用的信息完整送到了模型面前；**最终生成的响应**是否忠实于上下文、是否回答了问题。第 8 章的评估标准、评估步骤和 Ragas 框架，全部围绕这三个输出展开——每一段流水线都能被打分，也都能被归因。

## 本章路线图：标准 → 步骤 → 框架 → 实战

围绕 RAG 系统的评估，本章按四步展开：

```mermaid
flowchart LR
    A["RAG 评估标准"] --> B["RAG 评估三大步骤"]
    B --> C["自动化评估框架 Ragas"]
    C --> D["实战 评估制度问答 baseline"]
```

1. **梳理评估标准**：先定义"什么算好"——没有公认的标准，评估就无从谈起；
2. **给出三大步骤**：把评估拆成可操作的流程；
3. **介绍 Ragas 框架**：一个自动化的 RAG 评估框架，把标准与步骤工程化，不用手工逐题打分；
4. **实战**：用 Ragas 对第 7 章构建好的制度问答 baseline 做一次真实评估，拿到基线分数。

## 归因演示：评估如何"指出方向"

"评估指方向"听起来抽象，但它的计算原理很朴素。下面的纯标准库程序把 6 道题的评估记录（检索是否命中、答案是否正确——**模拟评估结果，已声明**；真实评估需要 RAG 系统加 Ragas 加模型环境，第 8-5 篇实战会做）聚合成组件级指标，并把答案错误逐个归因：

```python
# -*- coding: utf-8 -*-
"""Evaluation as compass (stdlib only, Python 3.7).

Aggregate per-question QA records into component metrics to show that
evaluation is not just a score but points at WHICH pipeline segment to fix.
RECORDS are SIMULATED evaluation results (declared): a real evaluation run
needs a RAG system + Ragas + LLM environment (that is chapter 8-5's job).
Record = (question, retrieval_hit, answer_correct).
"""
RECORDS = [
    (u"年假有几天", True, True),
    (u"旷工怎么处理", True, True),
    (u"住宿限额是多少", True, True),
    (u"坐高铁能报销吗", False, False),
    (u"出差补贴怎么补", False, False),
    (u"报销流程是什么", True, False),
]


def report(records):
    n = len(records)
    ret_hits = sum(1 for _, r, a in records if r)
    ans_ok = sum(1 for _, r, a in records if a)
    ret_caused = [(q, r, a) for q, r, a in records if not r and not a]
    gen_caused = [(q, r, a) for q, r, a in records if r and not a]
    print("questions: {}".format(n))
    print("retrieval hit rate : {}/{} = {:.1f}%".format(ret_hits, n, 100.0 * ret_hits / n))
    print("answer accuracy    : {}/{} = {:.1f}%".format(ans_ok, n, 100.0 * ans_ok / n))
    print("answer failures    : {} total".format(len(ret_caused) + len(gen_caused)))
    print("  caused by retrieval miss (fix retrieval first): {}".format(
        [q for q, _, _ in ret_caused]))
    print("  caused by generation itself (fix prompt/LLM)  : {}".format(
        [q for q, _, _ in gen_caused]))


if __name__ == u"__main__":
    report(RECORDS)
```

本机 Python 3.7.4 实测输出：

```text
questions: 6
retrieval hit rate : 4/6 = 66.7%
answer accuracy    : 3/6 = 50.0%
answer failures    : 3 total
  caused by retrieval miss (fix retrieval first): ['坐高铁能报销吗', '出差补贴怎么补']
  caused by generation itself (fix prompt/LLM)  : ['报销流程是什么']
```

读这份报告的方式就是"评估指方向"的含义：**总指标**（检索命中率 66.7%、答案准确率 50.0%）回答"好不好"；**归因明细**回答"先修哪"——3 个答案失败里，2 个是检索没命中导致的（上下文根本没送到模型面前，模型只能凭幻觉作答），只有 1 个是检索正常但生成出错。结论自然浮出：优先修检索，而不是急着调提示词或换模型。没有这份归因，你可能在提示词上空耗一周。Ragas 框架本质上就是把这类统计自动化、标准化。

## 小结

- RAG 系统构建完成后，有效评估是提升的关键：评估既是项目好坏的标准，也是优化方向的指南针。
- 评估的对象是 RAG 流水线的三个可测输出：检索召回的相关信息、增强上下文、最终生成的响应。
- 本章路线图四步：评估标准 → 评估三大步骤 → Ragas 自动化评估框架 → 用 Ragas 实战评估制度问答 baseline。
- 归因的朴素原理（实测演示）：把"检索是否命中"与"答案是否正确"分开统计，答案失败就能分清是检索失手还是生成失手——先修占比更大的那个环节。
- 评估做在前面，第 9 章的 14 种检索增强优化才有靶子：每一项优化，都要用这一章建立的评估体系验证是否真的涨分。

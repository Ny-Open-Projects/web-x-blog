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

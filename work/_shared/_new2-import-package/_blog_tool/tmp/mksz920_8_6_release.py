# -*- coding: utf-8 -*-
"""Chapter-closing artifact: release readiness checklist (stdlib, 3.7).

Combines the four Ragas metrics (chapter 8-4/8-5) with the dataset-size
lesson (8-5: two demo questions are NOT enough) into a GO / NO-GO release
decision. Thresholds (0.8 per metric, 30+ questions) are declared
engineering choices for the demo, not universal constants.
Scores in scenario A SIMULATE a fresh release candidate (declared);
scenario B uses the same scores with a proper question set.
"""
METRICS = [
    (u"faithfulness", u"忠诚度", u"生成端", u"答案与上下文事实一致", u"验证答案陈述能否从上下文推断"),
    (u"answer_relevancy", u"答案相关性", u"生成端", u"答案回应用户提问", u"逆运算：潜在问题与原问题的相似度均值"),
    (u"context_recall", u"上下文召回", u"检索端", u"相关上下文能被找到", u"标准答案陈述可推断占比"),
    (u"context_precision", u"上下文精度", u"检索端", u"相关上下文排在前面", u"累加权重加权平均，除以命中数"),
]

METRIC_THRESHOLD = 0.8
MIN_QUESTIONS = 30

SCENARIOS = [
    (u"A 两道演示题的候选版本", 2,
     {u"faithfulness": 0.92, u"answer_relevancy": 0.88,
      u"context_recall": 0.95, u"context_precision": 0.90}),
    (u"B 扩充题集后的候选版本", 50,
     {u"faithfulness": 0.92, u"answer_relevancy": 0.88,
      u"context_recall": 0.95, u"context_precision": 0.90}),
]


def release_check(name, n_questions, scores):
    print("== scenario: {} ({} questions)".format(name, n_questions))
    go = True
    for key, cn, _, _, _ in METRICS:
        v = scores[key]
        ok = v >= METRIC_THRESHOLD
        go = go and ok
        print("   {:<18} {:.2f} {} (threshold {})".format(cn, v, "PASS" if ok else "LOW", METRIC_THRESHOLD))
    if n_questions < MIN_QUESTIONS:
        go = False
        print("   题集覆盖 {} questions < {} -> 评估置信度不足，扩充题集后再判".format(n_questions, MIN_QUESTIONS))
    print("   DECISION: {}".format("GO - 可以上线部署" if go else "NO-GO - 继续迭代"))
    print()


if __name__ == u"__main__":
    print("=== metric quick reference (chapter 8 recap) ===")
    for key, cn, side, purpose, method in METRICS:
        print("  {:<18} [{}] {} | 计算: {}".format(cn, side, purpose, method))
    print()
    print("=== release readiness check ===")
    for name, n, scores in SCENARIOS:
        release_check(name, n, scores)

# -*- coding: utf-8 -*-
"""Optimization registry: RAG enhancement techniques mapped to the four
Ragas metrics they aim to improve (stdlib, 3.7).

Techniques named here are the ones this course chapter teaches (factual);
the "target metric" column is an ENGINEERING INTERPRETATION declared as such,
not a theorem - each mapping must be verified with the chapter-8 evaluation
loop in practice.
"""
# (technique, stage, family, target metrics, lesson)
REGISTRY = [
    (u"Query2doc", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"HyDE", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"子问题查询", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"问题改写", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"Task Step Back", u"检索前", u"查询增强", [u"上下文召回"], u"9-4"),
    (u"多索引增强", u"索引侧", u"多索引", [u"上下文召回"], u"9-5"),
    (u"融合检索", u"检索后", u"融合", [u"上下文召回", u"上下文精度"], u"9-6"),
    (u"重排序 Re-rank", u"检索后", u"重排", [u"上下文精度"], u"9-7"),
    (u"迭代检索增强", u"系统性", u"迭代", [u"上下文召回", u"答案相关性"], u"9-8"),
    (u"Self-RAG 验证判别", u"系统性", u"自评估", [u"忠实性", u"答案相关性"], u"9-9"),
]

STAGES = [u"检索前", u"索引侧", u"检索后", u"系统性"]
METRICS = [u"上下文召回", u"上下文精度", u"忠实性", u"答案相关性"]


if __name__ == u"__main__":
    print("=== optimization registry: technique -> target metric ===")
    for tech, stage, family, metrics, lesson in REGISTRY:
        print("  {:<14} [{:<4}|{:<6}] -> {} (lesson {})".format(
            tech, stage, family, "+".join(metrics), lesson))
    print()
    print("=== stage x metric matrix (which stage can move which metric) ===")
    header = "  {:<8} {}".format("stage", "  ".join(m for m in METRICS))
    print(header)
    for stage in STAGES:
        marks = []
        for m in METRICS:
            hit = any(stage == s and m in ms for _, s, _, ms, _ in REGISTRY)
            marks.append("  +  " if hit else "  .  ")
        print("  {:<8}{}".format(stage, "".join(marks)))

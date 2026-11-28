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

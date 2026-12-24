# -*- coding: utf-8 -*-
"""Rerank workflow reproduced with stdlib (Python 3.7). Lesson 9-16.

Lesson workflow: BM25 top-k -> (query, doc) pairs -> cross-encoder logits ->
sort -> select top-1 -> RAG pipeline with context_query_type='doc'.

Part A: sorting arithmetic on the course-reported bge-reranker-base logits
        (COURSE_LOGITS is DECLARED - real inference needs GPU + transformers).
        The sort itself is computed for real.
Part B: full rerank workflow where the scorer is a REAL lexical pointwise
        score (IDF-weighted query-bigram coverage with BM25-style tf
        saturation) computed per (query, doc) pair - a declared stand-in for
        the cross-encoder, which needs GPU. Initial retriever order is
        DECLARED as simulated (course: relevant doc ranked #3 by BM25).
"""
import math

K1 = 1.2
B = 0.75

QUERY = u"我要请病假100天"
RETRIEVED = [
    u"婚假规定：符合法定结婚年龄的员工可享受三天婚假，需提前一周提交申请。",
    u"请假流程：病假需提供二级以上医院证明，提前一天在OA系统提交申请。",
    u"病假工资：病假期间工资按当地最低工资标准的80%发放，连续病假满一百天，超出部分按60%发放。",
]
INIT_ORDER = [0, 1, 2]   # DECLARED: retriever order (course: relevant doc at #3)
COURSE_LOGITS = [-4.0480, -4.0110, 0.5134]  # DECLARED: lesson-reported logits


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def pointwise_scores(query, docs):
    """Lexical (query, doc) pair scoring: IDF-weighted query-bigram coverage
    with BM25-style tf saturation. Stand-in for the cross-encoder."""
    docs_bg = [bigrams(d) for d in docs]
    N = len(docs_bg)
    df = {}
    for d in docs_bg:
        for t in set(d):
            df[t] = df.get(t, 0) + 1
    lengths = [len(d) for d in docs_bg]
    avg_len = sum(lengths) / float(N)
    q_bg = bigrams(query)
    out = []
    for i, d in enumerate(docs_bg):
        s = 0.0
        for t in q_bg:
            tf = d.count(t)
            if tf == 0:
                continue
            idf = math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5))
            norm = K1 * (1 - B + B * lengths[i] / avg_len)
            s += idf * tf * (K1 + 1) / (tf + norm)
        out.append(s)
    return out


if __name__ == u"__main__":
    print("Part A: sort the lesson-reported logits (declared values, real sort)")
    print("logits =", COURSE_LOGITS)
    neg = [-s for s in COURSE_LOGITS]           # same as scores.cpu().numpy() * -1
    doc_sort_ids = sorted(range(len(neg)), key=lambda i: neg[i])  # argsort ascending
    print("doc_sort_ids =", doc_sort_ids)
    print("top-1 doc index =", doc_sort_ids[0], "-> '{}'".format(RETRIEVED[doc_sort_ids[0]][:12]))
    print()
    print("Part B: rerank over (query, doc) pairs (real lexical scorer)")
    print("query = '{}'".format(QUERY))
    print("initial retriever order (DECLARED simulated):", INIT_ORDER)
    print("pairs and scores:")
    for rank, idx in enumerate(INIT_ORDER, 1):
        print("  in-#{:<2} score={:.4f} d{} {}".format(
            rank, pointwise_scores(QUERY, RETRIEVED)[idx], idx + 1, RETRIEVED[idx][:18]))
    scores = pointwise_scores(QUERY, RETRIEVED)
    new_order = sorted(range(len(scores)), key=lambda i: -scores[i])
    print("after rerank (scores sorted desc):", new_order)
    for rank, idx in enumerate(new_order, 1):
        print("  out-#{:<2} score={:.4f} d{} {}".format(rank, scores[idx], idx + 1, RETRIEVED[idx][:18]))
    top1 = new_order[0]
    print("selected top-1: d{} {}".format(top1 + 1, RETRIEVED[top1]))
    print("next step: pass it to pipeline with context_query_type='doc' (LLM call needs API, not run here)")

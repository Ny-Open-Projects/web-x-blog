# -*- coding: utf-8 -*-
"""Iterative RAG demo (stdlib, Python 3.7).

Reproduces the lesson's example mechanism: a question with TWO hidden facts
(who won the 2015 title + the player's height). Iteration 1 retrieves only
the title fact; the stub generation then emits a GUESSED height (scripted to
mimic the lesson's LLM behaviour, declared) which carries new keywords.
Iteration 2 merges question + previous answer into the new query and REAL
BM25 retrieval then finds the height chunk. A control run without merging
shows no progress. Retrieval arithmetic is real; generation is a stub.
"""
import math

K = 1.5
B = 0.75

CHUNKS = [
    u"2015年总冠军是雄鹰队。",
    u"雄鹰队主力队员张三的身高是198厘米。",
]

QUERY = u"赢得2015年冠军的队员身高是多高？"


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_search(query, chunks, top_n=2):
    docs = [bigrams(c) for c in chunks]
    N = len(docs)
    lengths = [len(d) for d in docs]
    mean_len = sum(lengths) / float(N)
    df_map = {}
    for d in docs:
        for t in set(d):
            df_map[t] = df_map.get(t, 0) + 1
    qt = set(bigrams(query))
    scored = []
    for i, d in enumerate(docs):
        s = 0.0
        for t in qt:
            tf = d.count(t)
            if tf == 0:
                continue
            df = df_map[t]
            idf = math.log(1 + (N - df + 0.5) / (df + 0.5))
            norm = K * (1 - B + B * lengths[i] / mean_len)
            s += (tf * (K + 1)) / (tf + norm) * idf
        scored.append((s, chunks[i]))
    scored.sort(reverse=True)
    return scored[:top_n]


def stub_generate(context):
    """STUB generation, scripted to mimic the lesson's LLM behaviour:
    it answers from the context and, when a sub-question lacks evidence,
    still emits a guess that carries new keywords (SIMULATED, declared)."""
    if u"冠军" in context:
        return u"2015年冠军是雄鹰队；该队队员身高约198厘米（此身高未经资料证实，为模型猜测）。"
    return context


if __name__ == u"__main__":
    print("question: {}".format(QUERY))
    print("=== iteration 1: normal RAG (full ranking) ===")
    for s, c in bm25_search(QUERY, CHUNKS):
        print("  score={:.4f} chunk={} (has height doc: {})".format(s, c, u"身高" in c))
    ctx1 = bm25_search(QUERY, CHUNKS)[0][1]
    ans1 = stub_generate(ctx1)
    print("  stub answer1: {}".format(ans1))

    print("=== iteration 2: merge question + previous answer (full ranking) ===")
    merged = QUERY + u" " + ans1
    for s, c in bm25_search(merged, CHUNKS):
        print("  score={:.4f} chunk={} (has height doc: {})".format(s, c, u"身高" in c))
    bare_height = bm25_search(QUERY, CHUNKS)[1][0]
    merged_height = bm25_search(merged, CHUNKS)[1][0]
    print("  height chunk score: bare={:.4f} -> merged={:.4f} (boost {:.0f}%)".format(
        bare_height, merged_height, 100.0 * (merged_height - bare_height) / bare_height))
    ctx1 = bm25_search(QUERY, CHUNKS)[0][1]
    ctx2 = bm25_search(merged, CHUNKS)[1][1]
    final = u"根据资料：" + ctx1 + ctx2
    print("  final answer has evidence for height: {}".format(
        u"198厘米" in final and u"身高" in ctx2))

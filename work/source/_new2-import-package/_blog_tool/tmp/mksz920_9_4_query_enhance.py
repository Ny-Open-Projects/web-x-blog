# -*- coding: utf-8 -*-
"""Query enhancement effect on sparse retrieval (stdlib, Python 3.7).

Real BM25 (same implementation as lesson 9-3) over the policy corpus.
The enhanced query texts (pseudo-document for Query2doc, rewritten variants
for query rewriting) are SIMULATED LLM outputs (declared): generating them
for real needs an LLM environment. The before/after retrieval difference
they produce is REAL arithmetic.
"""
import math

K = 1.5
B = 0.75

KNOWLEDGE = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
]


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def build_chunks(chunk_size=20, overlap=4):
    chunks = []
    step = chunk_size - overlap
    for doc in KNOWLEDGE:
        i = 0
        while i < len(doc):
            chunks.append(doc[i:i + chunk_size])
            i += step
    return chunks


def bm25_search(query, chunks, top_n=1):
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


GT_KEY = u"补助"

# SIMULATED LLM outputs (declared) - real generation needs an LLM environment
PSEUDO_DOC = u"出差补贴通常指差旅补助，包括伙食补助费和住宿补助，按职级与地区标准发放。"
REWRITES = [
    u"伙食补助费的标准是多少？",
    u"差旅补助有哪些种类？",
    u"出差补助按什么标准发放？",
]


def hit(query, chunks):
    return GT_KEY in bm25_search(query, chunks)[0][1]


if __name__ == u"__main__":
    chunks = build_chunks()
    q = u"出差补贴怎么补"
    print("=== baseline: raw sparse retrieval ===")
    s, top = bm25_search(q, chunks)[0]
    print("  query='{}' -> top1 score={:.4f} chunk='{}' -> {}".format(q, s, top, "HIT" if hit(q, chunks) else "MISS"))

    print("=== query2doc: merge query + pseudo-doc (SIMULATED LLM text) ===")
    merged = q + u" " + PSEUDO_DOC
    s, top = bm25_search(merged, chunks)[0]
    print("  merged query top1 score={:.4f} chunk='{}' -> {}".format(s, top, "HIT" if hit(merged, chunks) else "MISS"))

    print("=== query rewriting: multi-angle variants (SIMULATED LLM text) ===")
    contexts = []
    for v in REWRITES:
        s, top = bm25_search(v, chunks)[0]
        contexts.append(top)
        print("  variant='{}' -> top1 chunk='{}' {}".format(v, top, "(hit)" if GT_KEY in top else "(no hit)"))
    union_has = any(GT_KEY in c for c in contexts)
    print("  union of retrieved contexts contains '{}': {}".format(GT_KEY, union_has))

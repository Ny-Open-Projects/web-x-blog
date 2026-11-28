# -*- coding: utf-8 -*-
"""Improved RAG pipeline routing reproduced with stdlib (Python 3.7).

The lesson's run_rag_pipeline accepts a context_query plus its TYPE and
routes retrieval accordingly:
  type="query"  -> text search (BM25-like; here the real BM25 from 9-3)
  type="vector" -> vector search by embedding (cosine on a hash-vector
                   stub; a real run uses the BGE-M3 embedding function)
  type="doc"    -> documents already retrieved (passed straight through)
The retrieved docs are joined as numbered context lines, exactly like the
lesson's pipeline ("上下文1：..."). Arithmetic is real; the embedding is a
declared stub.
"""
import hashlib
import math

K = 1.5
B = 0.75
DIM = 256

CHUNKS = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
]


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def embed(text):
    """STUB embedding (declared): char-bigram hash vector."""
    vec = [0.0] * DIM
    text = text.replace(u" ", u"").replace(u"\n", u"")
    for i in range(len(text) - 1):
        h = int(hashlib.md5(text[i:i + 2].encode(u"utf-8")).hexdigest(), 16)
        vec[h % DIM] += 1.0
    return vec


def cosine(a, b):
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return sum(x * y for x, y in zip(a, b)) / (na * nb)


def bm25_rank(query, chunks):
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
    return scored


def vector_rank(vec, chunks):
    scored = [(cosine(vec, embed(c)), c) for c in chunks]
    scored.sort(reverse=True)
    return scored


def run_rag_pipeline(context_query, context_query_type, k=2):
    """Route retrieval by context_query type, then join numbered contexts."""
    if context_query_type == u"vector":
        ranked = vector_rank(context_query, CHUNKS)
    elif context_query_type == u"doc":
        ranked = [(1.0, doc) for doc in context_query]
    else:  # "query" -> text retrieval
        ranked = bm25_rank(context_query, CHUNKS)
    related = [c for _, c in ranked[:k]]
    context = u"\n".join(u"上下文{}：{}".format(i + 1, c) for i, c in enumerate(related))
    return related, context


if __name__ == u"__main__":
    print("=== route 1: type='query' (text search, real BM25) ===")
    related, ctx = run_rag_pipeline(u"旷工怎么处理", u"query")
    print(ctx)
    print()
    print("=== route 2: type='vector' (cosine over embedding stub) ===")
    related, ctx = run_rag_pipeline(embed(u"旷工怎么处理"), u"vector")
    print(ctx)
    print()
    print("=== route 3: type='doc' (docs passed through, e.g. from query2doc) ===")
    related_docs, _ = run_rag_pipeline(
        u"旷工怎么处理 请假规定 旷工以零点五天为单位", u"query")
    related, ctx = run_rag_pipeline(related_docs, u"doc")
    print(ctx)

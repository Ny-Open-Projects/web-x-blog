# -*- coding: utf-8 -*-
"""Baseline-think demo (stdlib only, Python 3.7).

Build a tiny QA test set, evaluate the RAG baseline, iterate on REAL
parameters (chunk overlap, retrieval top-k), show the metric moving.
Embedding is a deterministic char-bigram hash vector (STUB, declared);
no LLM is involved - the metric is retrieval hit rate: does any retrieved
chunk contain the expected keyword? All retrieval computations are REAL.
DIM=256 keeps hash collisions low enough for stable behaviour.
"""
import hashlib
import math

DIM = 256

DOCS = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
]

# (question, expected keyword that a correct retrieval must surface)
TESTSET = [
    (u"年假有几天", u"年假"),
    (u"旷工怎么处理", u"旷工"),
    (u"住宿限额是多少", u"住宿"),
    (u"坐高铁能报销吗", u"高铁"),
    (u"出差补贴怎么补", u"补助"),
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
    for doc in DOCS:
        i = 0
        while i < len(doc):
            c = doc[i:i + chunk_size]
            store.append({u"text": c, u"vec": embed(c)})
            i += step
    return store


def hit(question, store, k, keyword):
    qv = embed(question)
    scored = sorted(((cosine(qv, it[u"vec"]), it[u"text"]) for it in store),
                    key=lambda p: p[0], reverse=True)
    return any(keyword in t for _, t in scored[:k])


def evaluate(version, chunk_size, overlap, k):
    kb = build_kb(chunk_size, overlap)
    misses = [(q, kw) for q, kw in TESTSET if not hit(q, kb, k, kw)]
    hits = len(TESTSET) - len(misses)
    print("v{:<12} chunk_size={:<3} overlap={:<2} top-k={} -> chunks={} hit rate {}/{}".format(
        version, chunk_size, overlap, k, len(kb), hits, len(TESTSET)))
    return misses


if __name__ == u"__main__":
    print("=== test-set evaluation: baseline then two iterations ===")
    m0 = evaluate(u"0 baseline", 20, 0, 1)
    m1 = evaluate(u"1 +overlap", 20, 4, 1)
    m2 = evaluate(u"2 +topk", 20, 4, 2)
    print("=== persistent miss after all iterations ===")
    for q, kw in m2:
        print("  MISS '{}' (needs keyword '{}') - no chunk/param fix, needs a semantic embedding".format(q, kw))

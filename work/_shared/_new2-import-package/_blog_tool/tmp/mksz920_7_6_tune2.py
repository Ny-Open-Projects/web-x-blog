# -*- coding: utf-8 -*-
"""Re-tune with DIM=256 (less hash collision noise); find honest iteration story."""
import hashlib
import math

DIM = 256

DOCS = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
]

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


def topk(question, store, k):
    qv = embed(question)
    scored = sorted(((cosine(qv, it[u"vec"]), it[u"text"]) for it in store),
                    key=lambda p: p[0], reverse=True)
    return scored[:k]


CONFIGS = [
    (20, 0, 1),
    (20, 4, 1),
    (20, 4, 2),
    (10, 2, 1),
    (10, 2, 2),
]

for cs, ov, k in CONFIGS:
    kb = build_kb(cs, ov)
    hits = 0
    print("== chunk_size={} overlap={} top-k={} ({} chunks)".format(cs, ov, k, len(kb)))
    for q, kw in TESTSET:
        res = topk(q, kb, k)
        ok = any(kw in t for _, t in res)
        hits += 1 if ok else 0
        tops = u" || ".join(t for _, t in res)
        print("   {} {} -> {}".format("HIT " if ok else "MISS", q, tops[:64]))
    print("   hit rate {}/{}".format(hits, len(TESTSET)))

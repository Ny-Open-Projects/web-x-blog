# -*- coding: utf-8 -*-
"""Sparse retrieval preview (stdlib only, Python 3.7).

Implements a real sparse lexical retriever: char-bigram term-overlap scoring
over the policy corpus chunks. Sparse retrieval matches EXACT terms - it wins
on keyword questions and fails on synonyms (the term "补贴" never appears in
a document that says "补助"). Dense retrieval with a real embedding model is
the chapter's answer for that gap (preview of lesson 9-3; not run here).
"""
KNOWLEDGE = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
]

# (question, ground-truth keyword)
TESTSET = [
    (u"坐高铁能报销吗", u"高铁"),
    (u"旷工怎么处理", u"旷工"),
    (u"出差补贴怎么补", u"补助"),
]


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def build_kb(chunk_size, overlap):
    store = []
    step = chunk_size - overlap if chunk_size > overlap else 1
    for doc in KNOWLEDGE:
        i = 0
        while i < len(doc):
            c = doc[i:i + chunk_size]
            store.append({u"text": c, u"terms": set(bigrams(c))})
            i += step
    return store


def sparse_search(question, store):
    """Score = number of query bigrams present in the chunk (lexical overlap)."""
    qt = set(bigrams(question))
    scored = []
    for it in store:
        overlap = len(qt & it[u"terms"])
        scored.append((overlap, it[u"text"]))
    scored.sort(reverse=True)
    return scored[0]


if __name__ == u"__main__":
    kb = build_kb(20, 4)
    print("=== sparse retrieval (term overlap), top-1 per question ===")
    for q, gt in TESTSET:
        overlap, top = sparse_search(q, kb)
        ok = gt in top and overlap > 0
        print("  {} overlap={} -> {} | {}".format(
            q, overlap, top, "HIT" if ok else "MISS"))
    print()
    print("note: '补贴' vs '补助' share no bigram -> sparse cannot fix synonyms;")
    print("dense retrieval with a real embedding model is lesson 9-3's topic.")

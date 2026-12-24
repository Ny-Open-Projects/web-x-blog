# -*- coding: utf-8 -*-
"""Reciprocal Rank Fusion (RRF) reproduced with stdlib (Python 3.7).

Formula from the lesson: RRFscore(d) = sum_r 1/(k + r(d)), where r(d) is
d's rank in retriever r's result list and k=60 (lesson's empirical constant).
Ranked lists are the lesson's own example: sparse -> [A,B,C], dense -> [C,B,A].
Weights are the lesson's example: sparse 0.3 / dense 0.7 (dense favored).
All arithmetic below is REAL computation.
"""

K = 60.0


def rrf_score(doc, ranked_lists, weights):
    """sum over retrievers of weight_r / (k + rank_r(doc)); rank starts at 1."""
    total = 0.0
    detail = []
    for (name, ranking), w in zip(ranked_lists, weights):
        if doc in ranking:
            rank = ranking.index(doc) + 1
            contribution = w / (K + rank)
            total += contribution
            detail.append((name, rank, contribution))
    return total, detail


SPARSE = (u"sparse(BM25)", [u"A", u"B", u"C"])
DENSE = (u"dense(embedding)", [u"C", u"B", u"A"])

SCENARIOS = [
    (u"lesson weights: sparse 0.3 / dense 0.7", (0.3, 0.7)),
    (u"equal weights: 0.5 / 0.5", (0.5, 0.5)),
]

if __name__ == u"__main__":
    for name, weights in SCENARIOS:
        print("=== {} ===".format(name))
        scores = {}
        for doc in (u"A", u"B", u"C"):
            s, detail = rrf_score(doc, [SPARSE, DENSE], weights)
            scores[doc] = s
            parts = ", ".join("{}/({:.0f}+{})={:.6f}".format(w, K, r, c)
                              for (nm, r, c), w in zip(detail, weights))
            print("  doc {} : parts [{}] -> fused = {:.6f}".format(doc, parts, s))
        ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
        order = " > ".join("{}({:.6f})".format(d, s) for d, s in ranked)
        print("  fused ranking: {}".format(order))
        print()

# -*- coding: utf-8 -*-
"""EnsembleRetriever (BM25 + dense) reproduced with stdlib (Python 3.7).

Lesson workflow: sparse BM25 ranking + dense embedding ranking, fused by
RRF with weights [0.3 sparse / 0.7 dense]. Here:
- sparse ranking: REAL BM25 over the policy chunks (char-bigram tokens;
  declared - the lesson uses jieba word segmentation, no segmenter here).
- dense ranking: SIMULATED embedding order (declared) - a real run uses
  the BGE-M3 embedding function via zhidu_db.as_retriever().
- fusion: REAL RRF arithmetic (same formula as lesson 9-6).
Shows the lesson's scenario: a relevant chunk ranked low by BM25 alone is
promoted after fusion, then passed to the pipeline with type="doc".
"""
import math

K_RRF = 60.0
K = 1.5
B = 0.75

CHUNKS = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
    u"病假工资：病假期间工资按当地最低工资标准的80%发放，不同地区标准不同。",
    u"考勤管理：工作日实行打卡制度，每日打卡两次。",
]
QUERY = u"我要请病假100天"
DENSE_ORDER = [2, 0, 3, 1]  # SIMULATED embedding ranking (chunk indices)
WEIGHTS = (0.3, 0.7)


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_scores(query, chunks):
    docs = [bigrams(c) for c in chunks]
    N = len(docs)
    lengths = [len(d) for d in docs]
    mean_len = sum(lengths) / float(N)
    df_map = {}
    for d in docs:
        for t in set(d):
            df_map[t] = df_map.get(t, 0) + 1
    qt = set(bigrams(query))
    out = []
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
        out.append((s, i))
    out.sort(key=lambda p: p[0], reverse=True)
    return out


def rrf(rankings, weights):
    """rankings: list of chunk-index lists (best first). Returns fused list."""
    scores = {}
    for ranking, w in zip(rankings, weights):
        for pos, idx in enumerate(ranking, 1):
            scores[idx] = scores.get(idx, 0.0) + w / (K_RRF + pos)
    return sorted(scores.items(), key=lambda p: p[1], reverse=True)


if __name__ == u"__main__":
    sparse = bm25_scores(QUERY, CHUNKS)
    sparse_order = [i for _, i in sparse]
    print("query: '{}'".format(QUERY))
    print("=== BM25-only ranking (sparse) ===")
    for rank, (s, i) in enumerate(sparse, 1):
        print("  #{:<2} score={:.4f} c{} {}".format(rank, s, i + 1, CHUNKS[i][:26]))
    print()
    print("=== dense ranking (SIMULATED embedding order) ===")
    for rank, i in enumerate(DENSE_ORDER, 1):
        print("  #{:<2} c{} {}".format(rank, i + 1, CHUNKS[i][:26]))
    print()
    fused = rrf([sparse_order, DENSE_ORDER], WEIGHTS)
    print("=== fused top-3 (RRF, weights 0.3/0.7) ===")
    for rank, (i, s) in enumerate(fused[:3], 1):
        print("  #{:<2} rrf={:.6f} c{} {}".format(rank, s, i + 1, CHUNKS[i][:26]))
    print()
    sparse_scores = {i: s for s, i in sparse}
    for i, s in fused[:3]:
        print("  c{} sparse={:.4f} | fused={:.6f}".format(i + 1, sparse_scores.get(i, 0.0), s))
    rescued = [i for i, _ in fused[:3] if sparse_scores.get(i, 0.0) == 0.0]
    print("rescued by dense channel (BM25 score 0): {}".format(
        ["c{}".format(i + 1) for i in rescued] or "none"))
    print("next step: pass fused docs to pipeline with context_query_type='doc'")

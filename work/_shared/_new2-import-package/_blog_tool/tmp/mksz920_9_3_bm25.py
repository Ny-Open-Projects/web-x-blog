# -*- coding: utf-8 -*-
"""BM25 in action + word-order blindness (stdlib only, Python 3.7).

Part 1: a real BM25 (exact lesson formula) over the policy corpus, using
char-bigram tokenization (declared: no Chinese segmenter on this machine).
Part 2: the lesson's word-order examples with hand-segmented word bags
(declared) - identical word SETS produce identical BM25 scores, so a sparse
retriever cannot tell the two sentences apart. Semantic ranking needs a
dense embedding model (BGE/GTE), not runnable on this machine.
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
            c = doc[i:i + chunk_size]
            chunks.append(c)
            i += step
    return chunks


def bm25_score(query_terms, doc_terms, df_map, N, doc_len, mean_len):
    """BM25 exactly as in the lesson:
    sum_t tf*(k+1)/(tf + k*(1-b+b*ld/meanld)) * ln(1+(N-df+0.5)/(df+0.5))"""
    score = 0.0
    for t in query_terms:
        tf = doc_terms.count(t)
        if tf == 0:
            continue
        df = df_map[t]
        idf = math.log(1 + (N - df + 0.5) / (df + 0.5))
        norm = K * (1 - B + B * doc_len / mean_len)
        score += (tf * (K + 1)) / (tf + norm) * idf
    return score


def bm25_search(query, chunks):
    docs = [bigrams(c) for c in chunks]
    N = len(docs)
    lengths = [len(d) for d in docs]
    mean_len = sum(lengths) / float(N)
    terms = set(t for d in docs for t in d)
    df_map = {t: sum(1 for d in docs if t in d) for t in terms}
    qt = bigrams(query)
    scored = [(bm25_score(qt, d, df_map, N, lengths[i], mean_len), chunks[i])
              for i, d in enumerate(docs)]
    scored.sort(reverse=True)
    return scored


# hand-segmented word bags (declared) for the lesson's order examples
ORDER_DOCS = [
    (u"d1", u"男朋友送的礼物", [u"男朋友", u"送", u"的", u"礼物"]),
    (u"d2", u"送男朋友的礼物", [u"送", u"男朋友", u"的", u"礼物"]),
]

if __name__ == u"__main__":
    chunks = build_chunks()
    print("=== part 1: BM25 over the policy corpus (top-2 per query) ===")
    for q in (u"高铁能报销吗", u"旷工怎么处理"):
        res = bm25_search(q, chunks)
        print("  query: {}".format(q))
        for s, c in res[:2]:
            print("    score={:.4f} chunk={}".format(s, c))
    print()
    print("=== part 2: word-order blindness (hand-segmented word bags) ===")
    q_words = [u"男朋友", u"送", u"的", u"礼物"]
    word_df = {}
    for _, _, words in ORDER_DOCS:
        for w in set(words):
            word_df[w] = word_df.get(w, 0) + 1
    N = len(ORDER_DOCS)
    mean_len = sum(len(w) for _, _, w in ORDER_DOCS) / float(N)
    for name, text, words in ORDER_DOCS:
        s = bm25_score(q_words, words, word_df, N, len(words), mean_len)
        print("  query=[男朋友,送,的,礼物] vs {}: score={:.4f}".format(name, s))
    print("  -> identical word sets give identical scores: order semantics lost")
    print("  -> distinguishing them needs a dense embedding model (BGE/GTE)")

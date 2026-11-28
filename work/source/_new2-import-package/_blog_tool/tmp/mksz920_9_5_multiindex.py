# -*- coding: utf-8 -*-
"""Hypothetical-question index vs direct index (stdlib, Python 3.7).

Implements the lesson's "multi-index" idea for one concrete variant: index
each BIG chunk by the hypothetical questions an LLM could generate for it
(questions here are hand-written to SIMULATE LLM output, declared). Search
scores user question vs hypothesis questions (question-to-question), and the
RETURNS are the linked big chunks. Compare against indexing the big chunk
text directly. BM25 arithmetic is real (same formula as lesson 9-3).
"""
import math

K = 1.5
B = 0.75

# (id, big chunk text, hand-written hypothetical questions SIMULATING LLM output)
INDEX = [
    (u"d1", u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
     [u"年假有几天？", u"旷工如何处罚？", u"病假需要什么证明？"]),
    (u"d2", u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
     [u"坐高铁能报销吗？", u"住宿费限额是多少？", u"出差补助有哪些？"]),
]


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"").replace(u"？", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_score(query_terms, doc_terms, df_map, N, doc_len, mean_len):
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


def build_corpus(docs):
    corpus = []
    df_map = {}
    lengths = []
    for tid, text, questions in docs:
        terms = bigrams(text)
        corpus.append((tid, text, terms))
        lengths.append(len(terms))
        for t in set(terms):
            df_map[t] = df_map.get(t, 0) + 1
    return corpus, df_map, lengths, sum(lengths) / float(len(corpus))


def search_direct(query, corpus, df_map, lengths, mean_len):
    """Index = the big chunk text itself."""
    qt = set(bigrams(query))
    scored = [(bm25_score(qt, t, df_map, len(corpus), l, mean_len), tid, text)
              for (tid, text, t), l in zip(corpus, lengths)]
    scored.sort(reverse=True)
    return scored[0]


def build_hypo_index(docs):
    """Index = hypothetical questions linked to their big chunk."""
    rows = []
    df_map = {}
    lengths = []
    for tid, text, questions in docs:
        for q in questions:
            terms = bigrams(q)
            rows.append((tid, text, terms))
            lengths.append(len(terms))
            for t in set(terms):
                df_map[t] = df_map.get(t, 0) + 1
    return rows, df_map, lengths, sum(lengths) / float(len(rows))


def search_hypo(query, rows, df_map, lengths, mean_len):
    qt = set(bigrams(query))
    scored = [(bm25_score(qt, t, df_map, len(rows), l, mean_len), tid, text)
              for (tid, text, t), l in zip(rows, lengths)]
    scored.sort(reverse=True)
    return scored[0]


TESTS = [
    (u"年假有几天", u"年假"),
    (u"坐高铁能报销吗", u"高铁"),
    (u"出差补贴怎么补", u"补助"),
]

if __name__ == u"__main__":
    corpus, df1, l1, m1 = build_corpus(INDEX)
    rows, df2, l2, m2 = build_hypo_index(INDEX)
    print("=== direct index (big chunks) vs hypothetical-question index ===")
    for q, gt in TESTS:
        s1, tid1, txt1 = search_direct(q, corpus, df1, l1, m1)
        s2, tid2, txt2 = search_hypo(q, rows, df2, l2, m2)
        # HIT requires a positive retrieval signal AND the keyword in the
        # returned chunk - a zero-score retrieval is an arbitrary pick.
        print("  query='{}' (expects '{}')".format(q, gt))
        print("    direct: score={:.4f} -> d{} {}".format(
            s1, tid1[-1], "HIT" if (gt in txt1 and s1 > 0) else "MISS"))
        print("    hypo-q: score={:.4f} -> d{} {}".format(
            s2, tid2[-1], "HIT" if (gt in txt2 and s2 > 0) else "MISS"))
    print()
    print("note: hypothetical questions are hand-written to SIMULATE LLM output;")
    print("question-to-question matching fixes the synonym gap that the direct")
    print("index misses ('补贴' never matches '补助' on the document side).")

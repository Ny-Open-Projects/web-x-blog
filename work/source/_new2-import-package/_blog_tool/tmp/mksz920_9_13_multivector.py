# -*- coding: utf-8 -*-
"""MultiVectorRetriever reproduced with stdlib (Python 3.7).

Implements the lesson's two-step recipe for all three multi-index types:
  step 1: build a NEW-dimension index over the original chunks
          (parent-child split / summary / hypothetical questions)
          with metadata linking each index entry to its big-chunk id;
  step 2: search the NEW index, then resolve id_key -> big chunk in a
          byte store and RETURN THE BIG CHUNK.
Splitting honours the lesson's table rule: is_table chunks are copied
whole, never split. Summaries / hypothetical questions are hand-written
to SIMULATE LLM output (declared). Search arithmetic (BM25) is real.
"""
import math

K = 1.5
B = 0.75
ID_KEY = u"doc_id"

# (id, big chunk text, is_table)  -- d3 simulates a table chunk
DOCS = [
    (u"d1", u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。", 0),
    (u"d2", u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。", 0),
    (u"d3", u"| 违规类型 | 处理办法 | 旷工 | 按三倍扣发工资 |", 1),
]

# hand-written to SIMULATE LLM output (declared)
SUMMARIES = {
    u"d1": u"员工手册涵盖年假天数、病假证明与旷工处理规定。",
    u"d2": u"差旅标准涵盖交通费报销、住宿限额与伙食补助。",
    u"d3": u"考勤违规旷工处理办法表格。",
}
HYPO_QUESTIONS = {
    u"d1": [u"年假有几天？", u"旷工怎么处理？", u"病假需要什么证明？"],
    u"d2": [u"高铁能报销吗？", u"住宿限额是多少？", u"出差补助有哪些？"],
    u"d3": [u"旷工如何处罚？"],
}


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_search(query, entries, top_n=1):
    """entries: list of (metadata, search_text). Returns (score, payload)."""
    docs = [bigrams(text) for _, text in entries]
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
        scored.append((s, entries[i][0]))
    scored.sort(key=lambda p: p[0], reverse=True)
    return scored[:top_n]


def split_small(text, half=18):
    """Demo parent-child split: big chunk -> 2 small chunks."""
    mid = len(text) // 2
    return [text[:mid], text[mid:]]


class MultiVectorRetriever(object):
    """Search the index entries; return the linked big chunk via id_key."""

    def __init__(self, entries, store):
        self.entries = entries
        self.store = store

    def invoke(self, query):
        """Returns (doc_id, big chunk text) of the linked parent."""
        _, metadata = bm25_search(query, self.entries)[0]
        doc_id = metadata[ID_KEY]
        return doc_id, self.store[doc_id]


def build_entries(kind):
    entries = []
    store = {}
    for doc_id, text, is_table in DOCS:
        store[doc_id] = text
        if kind == u"parent":
            if is_table == 1:
                entries.append(({ID_KEY: doc_id}, text))
            else:
                for part in split_small(text):
                    entries.append(({ID_KEY: doc_id}, part))
        elif kind == u"summary":
            entries.append(({ID_KEY: doc_id}, SUMMARIES[doc_id]))
        elif kind == u"hypo":
            for q in HYPO_QUESTIONS[doc_id]:
                entries.append(({ID_KEY: doc_id}, q))
    return entries, store


RETRIEVERS = {}
for kind in (u"parent", u"summary", u"hypo"):
    entries, store = build_entries(kind)
    RETRIEVERS[kind] = MultiVectorRetriever(entries, store)

TESTS = [
    # (query, retriever, marker that the returned big chunk must contain)
    (u"旷工怎么处理", u"parent", u"旷工"),
    (u"报销制度大概讲什么", u"summary", u"差旅标准"),
    (u"出差补贴怎么补", u"hypo", u"补助"),
]

if __name__ == u"__main__":
    print("index entry counts: parent={} summary={} hypo={}".format(
        len(RETRIEVERS[u"parent"].entries),
        len(RETRIEVERS[u"summary"].entries),
        len(RETRIEVERS[u"hypo"].entries)))
    print("(table chunk d3 copied whole into parent index, never split)")
    print()
    for q, kind, marker in TESTS:
        doc_id, text = RETRIEVERS[kind].invoke(q)
        hit = marker in text
        print("query='{}' via {}-index -> {} : {} {}".format(
            q, kind, doc_id,
            text[:30] + u"..." if len(text) > 30 else text,
            "HIT" if hit else "MISS"))

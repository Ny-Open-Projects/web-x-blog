# -*- coding: utf-8 -*-
"""Mini Self-RAG state machine (stdlib, Python 3.7).

Three gates from the lesson, wired as a LangGraph-style routing loop:
  gate1 relevance    : is a retrieved chunk related to the question?
  gate2 faithfulness : is the answer supported by the context?
  gate3 usefulness   : does the answer address the question?
Retrieval is REAL BM25 (same as lesson 9-3). The gate verdicts here are
EXPLICIT toy rules standing in for the LLM judge prompts (declared); the
query-enhancement retry on gate1 failure is REAL (retrieves with a
rewritten variant). Refusal is the honest terminal state.
"""
import math

K = 1.5
B = 0.75
MAX_ITERS = 2
GT_NOTE = u"不知道，请咨询HR"

CHUNKS = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
]


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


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


# ---- toy judges standing in for LLM gate prompts (declared) ----
KEY_HINTS = {
    u"旷工怎么处理": u"旷工",
    u"出差补贴怎么补": u"补助",
    u"食堂几点开饭": u"食堂",
}
REWRITE = {u"出差补贴怎么补": u"出差补助有哪些？"}  # enhancement strategy


def gate1_relevance(question, chunk, score):
    """Is the retrieved chunk related to the question? (toy rule)
    Requires a positive retrieval signal - a zero-score pick is arbitrary."""
    key = KEY_HINTS[question]
    ok = score > 0 and key in chunk
    return ok, u"score={:.4f}, chunk {} 关键词 '{}'".format(
        score, u"含" if key in chunk else u"不含", key)


def stub_generate(question, chunk):
    """STUB generation (declared): extractive answer or honest refusal."""
    key = KEY_HINTS[question]
    if key in chunk:
        return u"根据制度资料：" + chunk
    return GT_NOTE


def gate2_faithfulness(answer, context):
    """Is the answer supported by the context? Extractive stub: by construction."""
    return u"根据制度资料：" in answer and u"。" in answer


def gate3_usefulness(question, answer):
    """Does the answer address the question? (toy rule)"""
    return KEY_HINTS[question] in answer


def self_rag(question):
    trace = []
    used = question
    for it in range(1, MAX_ITERS + 1):
        trace.append(u"[iter {}] retrieve with query='{}'".format(it, used))
        score, chunk = bm25_search(used, CHUNKS)[0]
        ok1, why1 = gate1_relevance(question, chunk, score)
        trace.append(u"[gate1 relevance] {} -> {}".format(why1, "PASS" if ok1 else "FAIL"))
        if not ok1:
            if it < MAX_ITERS and question in REWRITE:
                used = REWRITE[question]   # query-enhancement strategy
                continue
            trace.append(u"[terminal] " + GT_NOTE)
            return GT_NOTE, trace
        ans = stub_generate(question, chunk)
        g2 = gate2_faithfulness(ans, chunk)
        trace.append(u"[generate] {} ; [gate2 faithfulness] {}".format(
            ans, "PASS" if g2 else "FAIL"))
        if not g2:
            trace.append(u"[terminal] regenerations exhausted -> " + GT_NOTE)
            return GT_NOTE, trace
        g3 = gate3_usefulness(question, ans)
        trace.append(u"[gate3 usefulness] {}".format("PASS" if g3 else "FAIL"))
        if g3:
            trace.append(u"[terminal] answer accepted")
            return ans, trace
        if it < MAX_ITERS:
            used = question  # would switch strategy here
            continue
        trace.append(u"[terminal] " + GT_NOTE)
        return GT_NOTE, trace
    return GT_NOTE, trace


if __name__ == u"__main__":
    for q in (u"旷工怎么处理", u"出差补贴怎么补", u"食堂几点开饭"):
        ans, trace = self_rag(q)
        print("=== question: {} ===".format(q))
        for line in trace:
            print("  {}".format(line))
        print("  => answer: {}".format(ans))
        print()

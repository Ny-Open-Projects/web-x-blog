# -*- coding: utf-8 -*-
"""Self-RAG node mechanics (lesson 9-18) reproduced with stdlib (Python 3.7).

Nodes: retrieve / transform_query2doc / generate, plus grading.
State passing, counter increments and the context_query-vs-question branch
are REAL; LLM-generated texts (hypothetical doc, answer, Yes/No grades)
are DECLARED simulated (real generation needs an API). Retrieval is REAL
BM25 over a declared policy corpus. The supportedness grade uses a REAL
answer-in-context bigram containment check as a declared stand-in for the
LLM grader.
"""
import math

K = 1.5
B = 0.75
LIMIT_Q2DOC = 1   # threshold: allow only one query2doc retry (lesson rule)

QUERY = u"公司的假有哪些规定？"
CHUNKS = [
    u"事假规定：员工请事假需提前一天申请，事假期间工资停发，以半天为最小计算单位。",
    u"病假规定：病假需提供二级以上医院证明，病假期间工资按当地最低工资标准的80%发放。",
    u"婚假规定：符合法定结婚年龄的员工可享受三天婚假，需提前一周提交申请。",
    u"年假规定：工作满一年的员工每年享受五天带薪年假，需提前三天申请。",
    u"考勤管理：工作日实行打卡制度，每日打卡两次，迟到早退按旷工处理。",
    u"差旅标准：出差住宿一线城市限额五百元，伙食补助一百元，交通费用实报实销。",
]
SIM_HYPOTHETICAL_DOC = u"公司的假期包括年假、婚假、事假等：年假工作满一年每年五天；婚假三天；事假需提前一天申请。"
SIM_ANSWER = (u"工作满一年的员工每年享受五天带薪年假。"
              u"符合法定结婚年龄的员工可享受三天婚假。"
              u"员工请事假需提前一天申请。")


def bigrams(text, strip_punct=False):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    if strip_punct:
        for ch in u"，。：、；！？“”‘’":
            text = text.replace(ch, u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_ranking(query, chunks, k=3):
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
        hit = []
        for t in qt:
            tf = d.count(t)
            if tf == 0:
                continue
            df = df_map[t]
            idf = math.log(1 + (N - df + 0.5) / (df + 0.5))
            norm = K * (1 - B + B * lengths[i] / mean_len)
            s += (tf * (K + 1)) / (tf + norm) * idf
            hit.append(t)
        out.append((s, i, hit))
    out.sort(key=lambda p: p[0], reverse=True)
    return out[:k]


def rag_retrieve(q, k=3):
    top = bm25_ranking(q, CHUNKS, k)
    docs = [CHUNKS[i] for _, i, _ in top]
    context = u"\n".join(docs)
    return docs, context, top


def containment_ratio(answer, context):
    """REAL stand-in for the LLM supportedness grader: fraction of the
    answer's char-bigrams present in the context."""
    a_bg = set(bigrams(answer, strip_punct=True))
    c_bg = set(bigrams(context, strip_punct=True))
    if not a_bg:
        return 0.0
    return float(len(a_bg & c_bg)) / len(a_bg)


def retrieve(state):
    out = dict(state)
    q = out.get("context_query") or out["question"]   # course branch, REAL
    docs, context, top = rag_retrieve(q, 3)
    out["documents"] = docs
    out["context"] = context
    out["_retrieval_query"] = q
    out["_top_hits"] = [(round(s, 4), i + 1, hit) for s, i, hit in top]
    return out


def transform_query2doc(state):
    out = dict(state)
    out["context_query"] = SIM_HYPOTHETICAL_DOC       # DECLARED simulated LLM
    out["query2doc_count"] = out.get("query2doc_count", 0) + 1
    return out


def generate(state):
    out = dict(state)
    out["generation"] = SIM_ANSWER                    # DECLARED simulated LLM
    return out


if __name__ == u"__main__":
    print("=== scenario: weak retrieval -> query2doc retry -> grounded answer ===")
    state = {"question": QUERY, "context_query": None,
             "query2doc_count": 0, "rewrite_count": 0}
    print("[retrieve] context_query=None -> use question branch (REAL BM25)")
    state = retrieve(state)
    for s, i, hit in state["_top_hits"]:
        print("  score={:.4f} c{} hits={}".format(s, i, hit))
    print("[grade_documents] LLM grader (DECLARED simulated) -> 'no' "
          "(only one weak high-DF hit observed)")
    state = transform_query2doc(state)
    print("[transform_query2doc] set context_query (DECLARED simulated), "
          "query2doc_count={}".format(state["query2doc_count"]))
    print("[retrieve] context_query branch (REAL BM25)")
    state = retrieve(state)
    for s, i, hit in state["_top_hits"]:
        print("  score={:.4f} c{} hits={}".format(s, i, hit))
    print("[grade_documents] LLM grader (DECLARED simulated) -> 'yes'")
    print("[generate] answer (DECLARED simulated): {}".format(SIM_ANSWER))
    state = generate(state)
    ratio = containment_ratio(state["generation"], state["context"])
    print("[grade_answer] supportedness (REAL containment stand-in): "
          "ratio={:.3f} -> {}".format(ratio, "yes" if ratio >= 0.9 else "no"))
    print("[grade_answer] usefulness (DECLARED simulated) -> 'yes'")
    print("final state: query2doc_count={} rewrite_count={} documents={}".format(
        state["query2doc_count"], state["rewrite_count"], len(state["documents"])))
    print()
    print("=== loop-risk demo: why the counter exists (rule REAL, grader scripted) ===")
    count = 0
    for round_no in (1, 2):
        if count < LIMIT_Q2DOC:
            count += 1
            print("round {}: grader says 'no' (scripted); count={} < {} -> allow query2doc retry"
                  .format(round_no, count - 1, LIMIT_Q2DOC))
        else:
            print("round {}: grader says 'no' (scripted); count={} >= {} -> force proceed to generate"
                  .format(round_no, count, LIMIT_Q2DOC))
    print("without the counter, 'retrieve -> grade no -> query2doc' would loop forever")

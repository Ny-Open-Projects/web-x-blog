# -*- coding: utf-8 -*-
"""Iterative RAG (iter_retgen) reproduced with stdlib (Python 3.7). Lesson 9-17.

Lesson workflow: each non-final iteration generates an answer with an
"attempt allowed" prompt template at high temperature (1.1); the answer is
concatenated with the original query as the next retrieval query; the final
iteration regenerates with the original RAG template at lower temperature,
streamed.

Part A: control-flow dry run - the iteration loop mechanics are REAL
        (concatenation, template selection, temperature policy); the LLM
        answers are DECLARED simulated (real generation needs an API).
Part B: REAL BM25 retrieval comparison - bare query vs enriched query
        (query + first-iteration answer), over a declared policy corpus,
        mirroring the lesson's observation that the second retrieval
        returns richer documents.
"""
import math

K1 = 1.2
B = 0.75
K = 1.5

QUERY = u"公司的假有哪些，规定是什么？"
SIM_ANSWER = u"公司规定的假期类型主要包括：事假、病假、婚假、年假，各类假期需按流程提前申请。"
CHUNKS = [
    u"事假规定：员工请事假需提前一天申请，事假期间工资停发，以半天为最小计算单位。",
    u"病假规定：病假需提供二级以上医院证明，病假期间工资按当地最低工资标准的80%发放。",
    u"婚假规定：符合法定结婚年龄的员工可享受三天婚假，需提前一周提交申请。",
    u"年假规定：工作满一年的员工每年享受五天带薪年假，需提前三天申请。",
    u"考勤管理：工作日实行打卡制度，每日打卡两次，迟到早退按旷工处理。",
    u"差旅标准：出差住宿一线城市限额五百元，伙食补助一百元，交通费用实报实销。",
]


def bigrams(text):
    text = text.replace(u" ", u"").replace(u"\n", u"")
    return [text[i:i + 2] for i in range(len(text) - 1)]


def bm25_ranking(query, chunks):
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
    return out


def iter_retgen_dryrun(query, iter_num=2):
    """Control-flow reproduction: concatenation + policy are REAL,
    the generated answers are DECLARED simulated."""
    iter_answer = None
    log = []
    for i in range(iter_num):
        context_query = u"({})，({})".format(query, iter_answer) if iter_answer else query
        if i < iter_num - 1:
            policy = dict(template=u"iter_retgen_prompt_template (answer-attempt allowed)",
                          temperature=1.1, stream=False)
            iter_answer = SIM_ANSWER  # DECLARED simulated LLM call
        else:
            policy = dict(template=u"default RAG prompt_template (strict grounded answer)",
                          temperature=0.1, stream=True)
        log.append((i, context_query, policy))
    return log


if __name__ == u"__main__":
    print("Part A: iter_retgen control-flow dry run (answers DECLARED simulated)")
    for i, cq, pol in iter_retgen_dryrun(QUERY):
        print("--- iteration {} ({} of {}) ---".format(i + 1, "non-final" if i == 0 else "final", 2))
        print("context_query : {}".format(cq))
        print("template      : {}".format(pol["template"]))
        print("temperature={} stream={}".format(pol["temperature"], pol["stream"]))
    enriched = u"({})，({})".format(QUERY, SIM_ANSWER)
    print()
    print("Part B: BM25 retrieval, bare query vs enriched query (REAL BM25)")
    for label, q in [(u"bare query", QUERY), (u"enriched query", enriched)]:
        print("=== {} ===".format(label))
        print("query text: {}".format(q))
        for rank, (s, i, hit) in enumerate(bm25_ranking(q, CHUNKS)[:4], 1):
            print("  #{:<2} score={:.4f} c{} hits={} {}".format(
                rank, s, i + 1, hit, CHUNKS[i][:14]))
        print()
    bare = dict((i, s) for s, i, _ in bm25_ranking(QUERY, CHUNKS))
    enr = dict((i, s) for s, i, _ in bm25_ranking(enriched, CHUNKS))
    print("top chunk score: bare={:.4f} enriched={:.4f}".format(
        max(bare.values()), max(enr.values())))
    print("next step: final iteration streams the grounded answer (needs LLM API)")

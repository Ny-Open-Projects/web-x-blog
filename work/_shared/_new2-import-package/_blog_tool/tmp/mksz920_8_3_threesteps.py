# -*- coding: utf-8 -*-
"""Run the three RAG evaluation steps end to end (stdlib only, Python 3.7).

Step 1 DATASET  : questions + ground-truth key fact per question.
Step 2 METRICS  : context relevance / faithfulness / answer relevance.
Step 3 EXECUTION: feed dataset into a STUB RAG (deterministic hash embedding
                  for retrieval, extractive answer generation), collect
                  context + answer, compute metrics, print report.
Retrieval maths is REAL; embedding and generation are declared stubs.
"""
import hashlib
import math

DIM = 256

# ---------- Step 1: build the evaluation dataset ----------
DATASET = [
    (u"年假有几天", u"五天"),
    (u"旷工怎么处理", u"三倍"),
    (u"住宿限额是多少", u"五百元"),
    (u"坐高铁能报销吗", u"实报实销"),
    (u"出差补贴怎么补", u"补助"),
]

KNOWLEDGE = [
    u"员工手册：年假五天，病假需要医院证明，旷工以零点五天为单位按三倍扣发工资。",
    u"差旅标准：高铁二等座实报实销，住宿限额一线城市五百元，伙食补助一百元。",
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
    for doc in KNOWLEDGE:
        i = 0
        while i < len(doc):
            c = doc[i:i + chunk_size]
            store.append({u"text": c, u"vec": embed(c)})
            i += step
    return store


def retrieve(question, store, k=2):
    qv = embed(question)
    scored = sorted(((cosine(qv, it[u"vec"]), it[u"text"]) for it in store),
                    key=lambda p: p[0], reverse=True)
    return [t for _, t in scored[:k]]


# STUB generation: extractive - the answer quotes the retrieved context,
# or falls back to the baseline's "I don't know" line (lesson 7-5 template).
def generate(question, chunks):
    if not chunks:
        return u"不知道，请咨询HR"
    return u"根据制度资料：" + u"；".join(chunks)


# ---------- Step 2: define the metrics ----------
import re


def context_relevant(context, gt_key):
    return any(gt_key in c for c in context)


def answer_relevant(answer, gt_key):
    return gt_key in answer


def faithful(answer, context):
    claims = re.findall(u"[0-9]{4}|三倍|五天|五百元|一百元", answer)
    joined = u"".join(context)
    return all(c in joined for c in claims)


# ---------- Step 3: execute the evaluation ----------
def run_eval():
    kb = build_kb(20, 4)
    rows = []
    for q, gt in DATASET:
        ctx = retrieve(q, kb)
        ans = generate(q, ctx)
        rows.append({
            u"question": q, u"gt": gt, u"context": ctx, u"answer": ans,
            u"ctx_ok": context_relevant(ctx, gt),
            u"ans_ok": answer_relevant(ans, gt),
            u"faith": faithful(ans, ctx),
        })
    n = len(rows)
    print("=== per-question records ===")
    for r in rows:
        print("  {} ctx={} ans={} faithful={} | gt='{}'".format(
            r[u"question"], u"Y" if r[u"ctx_ok"] else u"N",
            u"Y" if r[u"ans_ok"] else u"N", u"Y" if r[u"faith"] else u"N", r[u"gt"]))
    ctx_rate = sum(1 for r in rows if r[u"ctx_ok"])
    ans_rate = sum(1 for r in rows if r[u"ans_ok"])
    faith_rate = sum(1 for r in rows if r[u"faith"])
    print("=== aggregate metrics ===")
    print("context relevance : {}/{}".format(ctx_rate, n))
    print("answer relevance  : {}/{}".format(ans_rate, n))
    print("faithfulness      : {}/{} (extractive stub: faithful by construction)".format(faith_rate, n))


if __name__ == u"__main__":
    run_eval()

# -*- coding: utf-8 -*-
"""Miniature two-pipeline RAG (stdlib only, Python 3.7).

Part 1 offline KB pipeline: parse -> chunk -> embed -> store.
Part 2 online QA pipeline : retrieve -> assemble prompt -> generate.

Embedding is a deterministic char-bigram hash vector (STUB - a real run
needs the BGE-M3 model). LLM generation is also a STUB that only marks
where the answer would be produced (needs a real LLM environment).
Retrieval (cosine similarity) and prompt assembly are REAL code paths.
"""
import hashlib
import math

DIM = 32


def embed(text):
    """STUB embedding: char-bigram counts hashed into a DIM vector."""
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


def chunk(text, size=20):
    """Demo fixed-size chunking (the lesson uses DeepDoc + recursive chunking)."""
    return [text[i:i + size] for i in range(0, len(text), size)]


# ---------- Part 1: offline knowledge-base pipeline ----------
DOCS = [
    u"员工手册：年假五天，病假需要医院证明。",
    u"差旅标准：高铁二等座实报实销，住宿限额三百元。",
]


def build_kb(docs):
    store = []
    for doc in docs:
        for c in chunk(doc):
            store.append({u"text": c, u"vec": embed(c)})
    return store


# ---------- Part 2: online QA pipeline ----------
PROMPT_TPL = u"你是企业制度问答助手，请仅依据以下资料回答问题。\n资料：{context}\n问题：{question}\n答案："


def retrieve(question, store, top_k=1):
    qv = embed(question)
    scored = sorted(((cosine(qv, item[u"vec"]), item) for item in store),
                    key=lambda p: p[0], reverse=True)
    return scored[:top_k]


def generate(prompt):
    """STUB generation: needs a real LLM environment (Qwen2-72B / API)."""
    return u"[simulated answer] based on retrieved context (stub)"


def ask(question, store):
    score, hit = retrieve(question, store)[0]
    prompt = PROMPT_TPL.format(context=hit[u"text"], question=question)
    return generate(prompt), hit[u"text"], score, prompt


if __name__ == u"__main__":
    kb = build_kb(DOCS)
    print("=== offline pipeline ===")
    print("kb built: {} chunks stored".format(len(kb)))
    for item in kb:
        print("  chunk: {}".format(item[u"text"]))
    print("=== online pipeline ===")
    ans, ref, score, prompt = ask(u"年假有几天", kb)
    print("retrieved: score={:.3f} chunk={}".format(score, ref))
    print("--- assembled prompt ---")
    print(prompt)
    print("--- LLM output ---")
    print("answer: {}".format(ans))
    print("references shown with answer: {}".format(ref))

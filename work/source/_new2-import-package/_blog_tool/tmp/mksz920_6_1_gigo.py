# -*- coding: utf-8 -*-
"""Garbage-in-garbage-out retrieval demo (pure stdlib, Python 3.7).

Same query, two knowledge bases built from the same clean docs:
  - clean KB: 3 policy documents
  - noisy KB: +1 corrupted entry (e.g. broken table / repeated boilerplate
    produced by bad document parsing) whose vector happens to sit close to
    many queries
Top-1 of the noisy KB gets hijacked by the garbage entry.
Vectors are hand-made simulated embeddings (declared); cosine = real math.
"""
import math

CLEAN_DOCS = [
    {"id": "d1", "text": u"入职满一年可享 5 天带薪年假", "vec": [0.9, 0.1, 0.2, 0.0]},
    {"id": "d2", "text": u"报销需发票和主管审批", "vec": [0.1, 0.9, 0.3, 0.0]},
    {"id": "d3", "text": u"机房进出需安全权限", "vec": [0.0, 0.2, 0.1, 0.9]},
]
GARBAGE = {"id": "dX", "text": u"(损坏条目：表格断裂/页眉页脚重复堆砌的无意义文本)",
           "vec": [0.95, 0.05, 0.15, 0.05]}
QUERY = [0.9, 0.0, 0.1, 0.0]   # 问题：年假有几天


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb)


def top1(docs, label):
    best = max(docs, key=lambda d: cosine(QUERY, d["vec"]))
    print("{}: top-1 = {}  sim={:.4f}  text={}".format(
        label, best["id"], cosine(QUERY, best["vec"]), best["text"]))


if __name__ == "__main__":
    print("query vector: {} (question about annual leave)".format(QUERY))
    print()
    top1(CLEAN_DOCS, "clean KB (3 docs)")
    top1(CLEAN_DOCS + [GARBAGE], "noisy KB (3 docs + 1 corrupted entry)")

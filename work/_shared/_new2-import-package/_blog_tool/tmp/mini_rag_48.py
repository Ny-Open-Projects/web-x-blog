# -*- coding: utf-8 -*-
"""迷你检索演示：用 mock embedding 复现 RAG 检索环节（模拟数据，仅为演示流程）。
知识库 5 条文本 -> 每条一个 4 维向量；查询 2 个问题各配向量；
按余弦相似度取 Top-2，观察命中的是否是语义最相关的条目。
"""
import math

KB = [
    ("年假有多少天",       [0.92, 0.15, 0.04, 0.03]),
    ("试用期多长",         [0.88, 0.10, 0.18, 0.02]),
    ("报销流程是什么",     [0.14, 0.90, 0.05, 0.08]),
    ("加班有补贴吗",       [0.10, 0.85, 0.20, 0.04]),
    ("公司食堂几点开门",   [0.05, 0.08, 0.12, 0.93]),
]

QUERIES = [
    ("假期可以休几天",   [0.90, 0.18, 0.06, 0.04]),
    ("打车费怎么报销",   [0.12, 0.88, 0.08, 0.10]),
]

def cosine(a, b):
    d = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(x * x for x in b))
    return d / (na * nb)

for q_text, q_vec in QUERIES:
    scored = sorted(((cosine(q_vec, v), t) for t, v in KB), reverse=True)
    print("查询：%s" % q_text)
    for score, text in scored[:2]:
        print("  Top命中  %.4f  %s" % (score, text))
    print()

# -*- coding: utf-8 -*-
"""最小向量检索演示：只用 Python 标准库，展示向量数据库的两大核心工作——
存向量、按余弦相似度找 Top-K。
注意：vec 是手工构造的 4 维模拟向量（真实 Embedding 通常是 768/1024/1536 维）。
"""
import math

# 模拟的企业知识库：每条文档对应一个 4 维向量
DOCS = [
    {"id": "d1", "text": "annual leave policy: 5 paid days after one year", "vec": [0.9, 0.1, 0.2, 0.0]},
    {"id": "d2", "text": "reimbursement needs invoice and manager approval", "vec": [0.1, 0.9, 0.3, 0.0]},
    {"id": "d3", "text": "business trip allowance covers hotel and transport", "vec": [0.2, 0.7, 0.1, 0.4]},
    {"id": "d4", "text": "server room access requires security clearance", "vec": [0.0, 0.2, 0.1, 0.9]},
    {"id": "d5", "text": "overtime pay follows labor law rules", "vec": [0.7, 0.2, 0.0, 0.1]},
]

QUERY_VEC = [0.9, 0.0, 0.1, 0.0]  # 用户问题（如"年假有几天"）转成的查询向量
TOP_K = 3


def cosine(a, b):
    """余弦相似度：衡量两个向量方向有多接近，越接近 1 越相似。"""
    dot = 0.0
    na = 0.0
    nb = 0.0
    for x, y in zip(a, b):
        dot += x * y
        na += x * x
        nb += y * y
    return dot / (math.sqrt(na) * math.sqrt(nb))


def search(query, docs, top_k):
    """暴力扫描：对每条文档算相似度，排序后取前 top_k 条。"""
    scored = []
    for d in docs:
        scored.append((cosine(query, d["vec"]), d["id"], d["text"]))
    scored.sort(reverse=True)
    return scored[:top_k]


if __name__ == "__main__":
    print("query vector:", QUERY_VEC)
    print("top-{} results (cosine similarity, brute-force scan over {} docs):".format(TOP_K, len(DOCS)))
    for score, doc_id, text in search(QUERY_VEC, DOCS, TOP_K):
        print("  {:.4f}  {}  {}".format(score, doc_id, text))

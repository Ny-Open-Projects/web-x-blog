# -*- coding: utf-8 -*-
"""MiniRAG: the full RAG pipeline skeleton in pure stdlib (Python 3.7).

knowledge build -> retrieve (cosine top-k) -> augment prompt -> (LLM call).
Vectors are hand-made simulated embeddings (declared). The LLM endpoint is
represented by the assembled prompt; everything else is real logic.
"""
import math

DOCS = [
    {"id": "d1", "text": u"入职满一年可享5天带薪年假。", "vec": [0.9, 0.1, 0.2, 0.0]},
    {"id": "d2", "text": u"报销需提供发票与主管审批。", "vec": [0.1, 0.9, 0.3, 0.0]},
    {"id": "d3", "text": u"机房进出需安全权限。", "vec": [0.0, 0.2, 0.1, 0.9]},
]

QUERY_VEC = [0.9, 0.0, 0.1, 0.0]   # 问题"年假有几天"的模拟向量
QUERY_TEXT = u"年假有几天？"


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb)


class MiniRAG(object):
    """RAG pipeline skeleton: knowledge build / retrieve / augment / generate."""

    def __init__(self):
        self.knowledge = []                       # 知识库构建阶段

    def add_knowledge(self, doc):
        self.knowledge.append(doc)

    def retrieve(self, query_vec, top_k=1):
        scored = [(cosine(query_vec, d["vec"]), d) for d in self.knowledge]
        scored.sort(key=lambda t: -t[0])
        return scored[:top_k]

    def build_prompt(self, query, hits):
        ctx = u"\n".join("[{}] sim={:.4f} {}".format(d["id"], s, d["text"]) for s, d in hits)
        return (u"请仅根据以下上下文回答问题。\n上下文：\n{}\n问题：{}".format(ctx, query))

    def ask(self, query_vec, query, top_k=1):
        hits = self.retrieve(query_vec, top_k)    # 查询检索阶段
        prompt = self.build_prompt(query, hits)   # 增强上下文
        return prompt                             # 生成阶段：prompt 交由 LLM


if __name__ == "__main__":
    rag = MiniRAG()
    for d in DOCS:
        rag.add_knowledge(d)
    print("knowledge base size:", len(rag.knowledge))
    print("---- assembled prompt sent to LLM ----")
    print(rag.ask(QUERY_VEC, QUERY_TEXT))

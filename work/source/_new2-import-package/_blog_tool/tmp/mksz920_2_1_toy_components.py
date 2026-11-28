# -*- coding: utf-8 -*-
"""RAG 三大核心组件协同的最小骨架（纯标准库预览版）。

- Embedding 模型：用"字符 n-gram 哈希计数"把文本变成 48 维向量（模拟真实向量化，
  真实 embedding 模型学到的是语义，这里只是演示机制）；
- 向量数据库：存向量，用余弦相似度做 Top-K 检索；
- 大语言模型：用玩具生成器模拟（真实场景由 LLM API 完成），只照上下文回答。
模拟部分均为显式声明。
"""
import hashlib
import math

DIM = 48

DOCS = [
    "【年假制度】入职满一年的员工每年享有5天带薪年假；工龄满十年的增加到10天。",
    "【报销制度】差旅费用需要在行程结束后15天内提交报销单，逾期不予受理。",
    "【考勤制度】工作日上班时间为9:00，下班时间为18:00，午休1小时。",
]

PUNCT = u"，。；：【】？?!、"


def ngrams(text):
    """去标点后取字符 1-gram 和 2-gram。"""
    t = "".join(ch for ch in text if ch not in PUNCT and not ch.isspace())
    grams = list(t)
    grams.extend(t[i:i + 2] for i in range(len(t) - 1))
    return grams


def bucket(gram):
    """一个 n-gram 稳定地映射到一个维度。"""
    h = int(hashlib.md5(gram.encode("utf-8")).hexdigest(), 16)
    return h % DIM


def embed(text):
    """哈希计数嵌入 + L2 归一化：文本越相似，向量夹角越小。"""
    vec = [0.0] * DIM
    for g in ngrams(text):
        vec[bucket(g)] += 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


def cosine(a, b):
    return sum(x * y for x, y in zip(a, b))


class ToyVectorDB(object):
    """极简向量数据库：插入文档向量，按余弦相似度取 Top-K。"""

    def __init__(self):
        self.rows = []

    def add(self, doc):
        self.rows.append((doc, embed(doc)))

    def search(self, query, top_k=1):
        q = embed(query)
        scored = [(cosine(q, v), doc) for doc, v in self.rows]
        scored.sort(key=lambda x: -x[0])
        return scored[:top_k]


def toy_llm(question, context):
    # 模拟 LLM：有上下文就照上下文回答；真实应用中这一步调用大模型 API
    return "根据检索到的资料：" + context


def rag_answer(question, db):
    print("查询：%s" % question)
    for s, d in db.search(question, top_k=len(db.rows)):
        print("  与%s…的相似度 = %.3f" % (d[:5], s))
    score, doc = db.search(question)[0]
    print("向量库 Top1 -> %s" % doc)
    print("玩具LLM（模拟）回答 -> %s" % toy_llm(question, doc))
    print("-" * 60)


if __name__ == "__main__":
    db = ToyVectorDB()
    for d in DOCS:
        db.add(d)
    rag_answer("年假有几天？", db)
    rag_answer("报销单最晚多久要交？", db)

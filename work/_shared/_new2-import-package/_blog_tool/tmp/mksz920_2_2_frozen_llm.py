# -*- coding: utf-8 -*-
"""演示大模型"知识时效性"短板与 RAG 补位（纯标准库，玩具模拟版）。

模拟说明：真实大模型的知识来自训练语料并存在知识截止日期，这里用一个
"冻结知识表"模拟这一行为；真实生成由 LLM API 完成，本例不伪造真实模型输出。
"""
import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

TRAINING_CUTOFF = "2024-06-30"  # 模拟：模型训练语料的知识截止日期

# 模拟：训练语料里学到的世界知识（停留在截止日期那天的状态）
FROZEN_KNOWLEDGE = {
    "团建": "2024年公司团建地点是杭州千岛湖。",
}

# 模拟：企业知识库里后来新增/更新的文档
FRESH_DOCS = [
    "2025年公司团建地点是青岛。",
    "2025年报销系统升级，报销单需在行程结束后10天内提交。",
]


def frozen_llm(question):
    """模拟冻结知识的模型：只会训练语料截止前学到的东西。"""
    for key, fact in FROZEN_KNOWLEDGE.items():
        if key in question:
            return fact + "（模型知识截止于 %s）" % TRAINING_CUTOFF
    return "抱歉，我不了解这件事。"


def retrieve(question, docs):
    """极简检索：问题里出现的关键词去知识库里找对应文档。"""
    for key in FROZEN_KNOWLEDGE:
        if key in question:
            for d in docs:
                if key in d:
                    return d
    return None


def rag_answer(question):
    doc = retrieve(question, FRESH_DOCS)
    if doc:
        return "根据最新知识库文档：" + doc
    return frozen_llm(question)


if __name__ == "__main__":
    q = "公司团建去哪？"
    print("问题：", q)
    print("直接问冻结知识的模型：", frozen_llm(q))
    print("接RAG后的回答        ：", rag_answer(q))

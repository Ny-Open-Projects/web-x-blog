# -*- coding: utf-8 -*-
"""最小 RAG 机制演示：检索增强 vs 直接提问（纯标准库，玩具模拟版）。

说明：真实 RAG 的"生成"一步由大模型 API 完成；这里用一个玩具生成器模拟 LLM
行为，重点演示 RAG 的机制本身：先检索、再拼接上下文、后生成。模拟部分均为
显式声明，不伪造任何真实大模型输出。
"""

KB = [
    "【年假制度】入职满一年的员工每年享有5天带薪年假；工龄满十年的增加到10天。",
    "【报销制度】差旅费用需要在行程结束后15天内提交报销单，逾期不予受理。",
    "【考勤制度】工作日上班时间为9:00，下班时间为18:00，午休1小时。",
]


def retrieve(query, kb, top_k=1):
    """极简检索：用查询与文档的字符级 2-gram 重叠数打分，返回得分最高的文档。"""
    q = query.replace("？", "").replace("?", "")
    grams = [q[i:i + 2] for i in range(len(q) - 1)]
    scored = []
    for doc in kb:
        s = sum(1 for g in grams if g in doc)
        scored.append((s, doc))
    scored.sort(key=lambda x: -x[0])
    return [doc for s, doc in scored[:top_k] if s > 0]


def llm_without_rag(question):
    """没有检索增强：模型参数里没有企业制度，只能承认不知道或开始编造（幻觉）。"""
    return "抱歉，我的训练数据里没有贵公司的制度，我不知道。"


def llm_with_rag(question, context):
    """有检索增强：把检索到的制度原文放进上下文，模型照着上下文回答。"""
    return "根据企业制度文档：" + context


def answer(question, use_rag=True):
    if use_rag:
        hits = retrieve(question, KB)
        if not hits:
            return llm_without_rag(question)
        return llm_with_rag(question, hits[0])
    return llm_without_rag(question)


if __name__ == "__main__":
    for q in ["年假有几天？", "差旅报销最晚什么时候提交？"]:
        print("问题：", q)
        print("不接RAG直接问：", answer(q, use_rag=False))
        print("接RAG后提问  ：", answer(q, use_rag=True))
        print("-" * 60)

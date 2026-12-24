# -*- coding: utf-8 -*-
"""RAG = 知识库 + 检索 + 大语言模型 的迷你实现（纯标准库，玩具模拟版）。

三个类严格对应三大核心组件；"大语言模型"用玩具生成器模拟（真实由 LLM API
完成），有上下文照着答，没上下文诚实承认——不伪造真实大模型输出。
重点演示：知识库可运行时更新维护。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")


class KnowledgeBase(object):
    """核心一：知识库——囊括企业私有数据，支持随时更新维护。"""

    def __init__(self, docs=None):
        self.docs = list(docs or [])

    def add(self, doc):
        self.docs.append(doc)  # 知识更新：直接追加新文档即可
        return self


class Retriever(object):
    """核心二：检索——根据用户问题在知识库中找出相关信息。"""

    def __init__(self, kb):
        self.kb = kb

    def search(self, query, top_k=1):
        q = query.replace("？", "").replace("?", "")
        grams = [q[i:i + 2] for i in range(len(q) - 1)]
        scored = [(sum(1 for g in grams if g in d), d) for d in self.kb.docs]
        scored.sort(key=lambda x: -x[0])
        return [d for s, d in scored[:top_k] if s > 0]


class ToyLLM(object):
    """核心三：大语言模型——基于检索到的上下文回答（模拟）。"""

    def answer(self, question, context):
        if context:
            return "根据知识库：" + context
        return "知识库里没有相关资料，我不能确定，建议查证后回答。"


def rag_answer(question, retriever, llm):
    hits = retriever.search(question)
    context = hits[0] if hits else None
    return llm.answer(question, context)


if __name__ == "__main__":
    kb = KnowledgeBase([
        "【报销制度】差旅费用需要在行程结束后15天内提交报销单，逾期不予受理。",
        "【考勤制度】工作日上班时间为9:00，下班时间为18:00，午休1小时。",
    ])
    retriever = Retriever(kb)
    llm = ToyLLM()

    q = "年假有几天？"
    print("问题：", q)
    print("更新知识库前的回答：", rag_answer(q, retriever, llm))

    # 知识库更新维护：新增年假制度文档后，同一个问题立刻能答
    kb.add("【年假制度】入职满一年的员工每年享有5天带薪年假；工龄满十年的增加到10天。")
    print("知识库新增【年假制度】文档")
    print("更新知识库后的回答：", rag_answer(q, retriever, llm))

# -*- coding: utf-8 -*-
"""企业员工助手的意图识别路由（纯标准库，玩具模拟版）。

按课程总体架构实现一个规则版路由器：先识别问题意图（制度问答 / 金融智库），
再把问题路由到对应 RAG 模块，从各自知识库检索后作答。
检索与生成均为玩具模拟（真实由向量检索 + LLM API 完成），显式声明。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

RULES = {
    "制度问答": ["考勤", "报销", "年假", "请假", "制度", "打卡"],
    "金融智库": ["股票", "基金", "财报", "投资", "市盈率", "净利润"],
}

KB = {
    "制度问答": [
        "【年假制度】入职满一年的员工每年享有5天带薪年假；工龄满十年的增加到10天。",
        "【报销制度】差旅费用需要在行程结束后15天内提交报销单，逾期不予受理。",
    ],
    "金融智库": [
        "【市盈率】市盈率等于股价除以每股收益，用来衡量股票估值高低。",
        "【净利润】净利润等于总收入减去总成本和税费，是盈利能力的核心指标。",
    ],
}


def classify(question):
    """意图识别：统计问题命中各模块关键词的数量，返回得分最高的意图。"""
    scores = {name: sum(1 for k in keys if k in question)
              for name, keys in RULES.items()}
    best = max(scores, key=lambda n: scores[n])
    if scores[best] == 0:
        return None, scores
    return best, scores


def retrieve(module, question):
    """极简检索：问题与该模块知识库文档做 2-gram 重叠打分。"""
    q = question.replace("？", "").replace("?", "")
    gs = [q[i:i + 2] for i in range(len(q) - 1)]
    scored = [(sum(1 for g in gs if g in d), d) for d in KB[module]]
    return max(scored)


def answer(question):
    module, scores = classify(question)
    if module is None:
        return "意图未识别，无法路由（两个模块得分均为 0）：%s" % scores
    score, doc = retrieve(module, question)
    return "路由到【%s】RAG（意图得分%s）-> %s" % (module, scores, doc)


if __name__ == "__main__":
    for q in ["年假有几天？", "市盈率怎么算？", "明天天气怎么样？"]:
        print("问题：", q)
        print("回答：", answer(q))
        print("-" * 60)

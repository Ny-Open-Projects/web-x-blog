# -*- coding: utf-8 -*-
"""Naive RAG vs Advanced RAG（检索前增强 + 检索后增强）玩具对比（纯标准库）。

- Naive：原始查询直接做字符 2-gram 重叠打分，取 Top-1；
- Advanced：
  - 检索前（Pre-Retrieval）：查询改写——同义词扩展（出差 -> 出差/差旅）；
  - 检索后（Post-Retrieval）：按关键词命中数重排 + 置信度阈值，不足则诚实兜底。
生成一步由玩具生成器模拟（真实由 LLM API 完成），显式声明。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

DOCS = [
    "【报销制度】差旅费用需要在行程结束后15天内提交报销单，逾期不予受理。",
    "【年假制度】入职满一年的员工每年享有5天带薪年假；工龄满十年的增加到10天。",
    "【考勤制度】工作日上班时间为9:00，下班时间为18:00，午休1小时。",
]

SYNONYMS = {"出差": ["出差", "差旅"], "报销": ["报销"]}


def grams(text):
    t = text.replace("？", "").replace("?", "")
    return [t[i:i + 2] for i in range(len(t) - 1)]


def naive_search(query, docs):
    """Naive：原始查询的 2-gram 重叠计数，返回全部候选得分。"""
    qg = grams(query)
    return [(sum(1 for g in qg if g in d), d) for d in docs]


def advanced_search(query, docs):
    """Advanced：检索前同义词扩展，检索后按关键词命中重排。"""
    expanded = []
    for term, variants in SYNONYMS.items():
        if term in query:
            expanded.extend(v for v in variants if v not in query)
    keywords = [w for w in SYNONYMS if w in query] + expanded
    scored = []
    for d in docs:
        score = sum(1 for w in keywords if w in d)
        scored.append((score, d))
    scored.sort(key=lambda x: -x[0])
    return keywords, scored


def naive_answer(query, docs):
    score, doc = max(naive_search(query, docs))
    if score == 0:
        return "（Naive）检索不到相关内容。"
    return "（Naive）Top-1 得分=%d，回答：%s" % (score, doc)


def advanced_answer(query, docs, threshold=2):
    keywords, scored = advanced_search(query, docs)
    best_score, best_doc = scored[0]
    if best_score < threshold:
        return "（Advanced）最高得分=%d < 阈值%d，诚实回答：知识库中没有足够相关的资料。" % (best_score, threshold)
    return "（Advanced）关键词=%s，Top-1 得分=%d，回答：%s" % (keywords, best_score, best_doc)


if __name__ == "__main__":
    q = "出差的花费怎么报销？"
    print("查询：", q)
    print()
    print("Naive 的候选得分：")
    for s, d in sorted(naive_search(q, DOCS), reverse=True):
        print("  %2d  %s" % (s, d[:6] + "…"))
    print(naive_answer(q, DOCS))
    print()
    kws, scored = advanced_search(q, DOCS)
    print("Advanced 的候选得分（关键词=%s）：" % kws)
    for s, d in scored:
        print("  %2d  %s" % (s, d[:6] + "…"))
    print(advanced_answer(q, DOCS))

# -*- coding: utf-8 -*-
"""Toy rule-based judge for the three RAG evaluation standards (stdlib, 3.7).

Uses the lesson's own examples. Each standard is implemented as a simple
EXPLICIT rule so readers can see the mechanics; real semantic judgement
needs a human or an LLM judge (that is what Ragas automates).
All verdicts below are computed by this script, not hand-written.
"""
CASE = {
    u"query": u"苹果公司是什么时候成立的？",
    u"context_good": u"苹果公司由史蒂夫·乔布斯和史蒂夫·沃兹尼亚克于1976年创立",
    u"context_bad": u"苹果公司发布了iPhone",
    u"answer_good": u"苹果公司成立于1976年",
    u"answer_bad": u"苹果公司是一家科技公司",
}

# 标准 1 上下文相关性：问题问"成立"，上下文必须包含"成立/创立"语义
RELEVANCE_KEYWORDS = [u"成立", u"创立"]


def context_relevant(ctx):
    return any(k in ctx for k in RELEVANCE_KEYWORDS)


# 标准 2 忠实性：答案中的每个数字事实都必须能在上下文中找到依据
import re


def numeric_claims(text):
    return re.findall(u"[0-9]{4}", text)


def faithful(answer, ctx):
    claims = numeric_claims(answer)
    return all(c in ctx for c in claims), claims


# 标准 3 答案相关性：时间类问题的答案必须直接给出年份
def answers_time_question(query):
    return u"什么时候" in query or u"哪一年" in query


def answer_relevant(query, answer):
    if answers_time_question(query):
        return len(numeric_claims(answer)) > 0
    return True


if __name__ == u"__main__":
    c = CASE
    print("query: {}".format(c[u"query"]))
    print("== standard 1: context relevance ==")
    for name in (u"context_good", u"context_bad"):
        ctx = c[name]
        print("  {:<12} relevant = {}".format(name, context_relevant(ctx)))
    print("== standard 2: faithfulness (answer vs context_good) ==")
    for name in (u"answer_good", u"answer_bad"):
        ok, claims = faithful(c[name], c[u"context_good"])
        print("  {:<11} claims={} faithful = {}".format(name, claims, ok))
    print("== standard 3: answer relevance ==")
    for name in (u"answer_good", u"answer_bad"):
        print("  {:<11} relevant = {}".format(name, answer_relevant(c[u"query"], c[name])))

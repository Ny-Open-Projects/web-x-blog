# -*- coding: utf-8 -*-
"""字符级二元模型：模拟大模型的"文字接龙"（纯标准库，玩具模拟）。

用 3 句制度语料训练一个字符级 bigram 模型：统计每个字后面接什么字、
各多少次；生成时按概率抽样——概率高的字机会大，但不总是选最高，
因此同一个问题（起点）每次生成的结果可能不同。这与真实大模型的行为
同构，只是真实模型的"概率表"由数千亿参数的网络给出。
"""

import collections
import io
import random
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

CORPUS = ("公司实行朝九晚六的考勤制度，迟到要扣分。"
          "年假需要提前三天申请，年假期间工资照发。"
          "报销单要在十五天内提交，报销流程走线上审批。")


def build_bigram(text):
    counts = collections.defaultdict(collections.Counter)
    for a, b in zip(text, text[1:]):
        counts[a][b] += 1  # 统计每个字后面接什么字、各多少次
    return counts


def generate(model, start, length=14, seed=1):
    rng = random.Random(seed)
    cur, out = start, [start]
    for _ in range(length):
        cands = model.get(cur)
        if not cands:
            out.append("。")
            break
        chars = list(cands)
        weights = [cands[c] for c in chars]
        cur = rng.choices(chars, weights=weights)[0]  # 按概率抽样
        out.append(cur)
    return "".join(out)


model = build_bigram(CORPUS)

dist = model["假"]
total = sum(dist.values())
print("「假」的下一个字概率分布：",
      {c: "%d/%d" % (n, total) for c, n in dist.items()})
print("以「年」开头接龙（seed=1）：", generate(model, "年", seed=1))
print("以「年」开头接龙（seed=7）：", generate(model, "年", seed=7))

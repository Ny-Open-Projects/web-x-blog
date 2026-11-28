# -*- coding: utf-8 -*-
"""完形填空（MLM）机制的玩具实现（纯标准库，自监督模拟）。

模拟声明：真实 BERT 是数十层 Transformer 编码器 + 海量参数，这里用
字符级上下文统计模拟其机制——被 mask 的字符由它的左右邻居在语料中的
统计规律预测出来，全程不需要人工标注（这正是 MLM 的精髓）。
"""

import collections
import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

CORPUS = ("机器学习很有趣。机器学习改变了世界。机器学习是AI的核心。"
          "电动机转得很快。学习动机很重要。")


def build_stats(text):
    nxt = collections.defaultdict(collections.Counter)   # 前字 -> 后字计数
    prv = collections.defaultdict(collections.Counter)   # 后字 -> 前字计数
    for a, b in zip(text, text[1:]):
        nxt[a][b] += 1
        prv[b][a] += 1
    return nxt, prv


def predict_masked(text, nxt, prv, smoothing=0.5):
    """text 中用 '_' 表示被 mask 的字符，返回候选字符的概率分布。"""
    i = text.index("_")
    prev_char, next_char = text[i - 1], text[i + 1]
    candidates = list(nxt[prev_char])          # 能接在"前字"后面的候选
    scores = []
    for c in candidates:
        left = nxt[prev_char][c]               # 语料中"前字->c"出现次数
        right = prv[next_char][c]              # 语料中"c->后字"出现次数
        scores.append(left * right + smoothing)  # 平滑项避免 0 概率
    total = sum(scores)
    return [(c, s / total) for c, s in
            sorted(zip(candidates, scores), key=lambda x: -x[1])]


if __name__ == "__main__":
    nxt, prv = build_stats(CORPUS)
    masked = "机_学习"                          # 原句是"机器学习"，挖掉"器"
    print("语料：%s" % CORPUS)
    print("挖空句子：%s（原句：机器学习）" % masked)
    for char, prob in predict_masked(masked, nxt, prv):
        print("  候选 %r 概率 %.3f" % (char, prob))

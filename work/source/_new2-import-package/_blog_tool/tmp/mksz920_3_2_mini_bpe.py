# -*- coding: utf-8 -*-
"""手搓一个迷你 BPE 分词器（纯标准库）。

BPE（Byte Pair Encoding，字节对编码）是大模型分词的常用算法：
从最小粒度字符出发，反复把最高频的相邻组合合并为新 token，直到词表达标。
"""

import io
import sys
from collections import Counter

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

CORPUS = ["best", "test", "rest", "vest", "fastest",
          "best", "test", "best"]  # 语料：词可重复出现


def to_symbols(word):
    return tuple(word)  # 初始：拆成最小粒度（字母）


def merge(word, pair):
    out, i = [], 0
    while i < len(word):
        if i < len(word) - 1 and (word[i], word[i + 1]) == pair:
            out.append(word[i] + word[i + 1])  # 相邻两符号合并为新 token
            i += 2
        else:
            out.append(word[i])
            i += 1
    return tuple(out)


words = [to_symbols(w) for w in CORPUS]
vocab = set(c for w in words for c in w)
print("初始词表（最小粒度字符）：", sorted(vocab))

merges = []
for step in (1, 2):
    pairs = Counter()
    for w in words:
        for a, b in zip(w, w[1:]):
            pairs[(a, b)] += 1  # 统计相邻组合的词频
    best_pair, freq = pairs.most_common(1)[0]
    new_token = best_pair[0] + best_pair[1]
    words = [merge(w, best_pair) for w in words]
    vocab.add(new_token)
    merges.append(best_pair)
    print("第%d轮：最高频相邻组合 %s 出现 %d 次 -> 合并为 %r 加入词表"
          % (step, best_pair, freq, new_token))

print("最终词表：", sorted(vocab))
print("用学到的子词切分新词：")
for word in ("fastest", "text"):
    sym = to_symbols(word)
    for pair in merges:
        sym = merge(sym, pair)
    print("  %s -> %s" % (word, " ".join(sym)))

# -*- coding: utf-8 -*-
"""向量空间中的语义关系：三个经典类比演示（纯标准库）。

说明：以下向量是手工构造的示意值（真实 word2vec/embedding 由模型从语料
中学出这类关系），用来直观展示「语义关系被编码进向量空间的方向」：
- 性别×皇室：king - man + woman ≈ queen
- 时态：walking - walked + swam ≈ swimming
- 国家×首都：Paris - France + Italy ≈ Rome
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")


def sub(a, b):
    return [x - y for x, y in zip(a, b)]


def add(a, b):
    return [x + y for x, y in zip(a, b)]


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(x * x for x in b) ** 0.5
    return dot / (na * nb) if na and nb else 0.0


def nearest(vocab, target, exclude):
    scored = sorted(((cosine(target, v), k) for k, v in vocab.items()
                     if k not in exclude), reverse=True)
    return scored


# 维度1：[皇室程度, 性别(+男/-女)]
SPACE_GENDER = {
    "man": [0.0, 1.0], "woman": [0.0, -1.0],
    "king": [0.9, 1.0], "queen": [0.9, -1.0],
    "prince": [0.6, 1.0], "princess": [0.6, -1.0],
}
# 维度2：[步行语义, 游泳语义, 时态(+过去/-进行)]
SPACE_TENSE = {
    "walked": [1.0, 0.0, 1.0], "walking": [1.0, 0.0, -1.0],
    "swam": [0.0, 1.0, 1.0], "swimming": [0.0, 1.0, -1.0],
}
# 维度3：[首都, 国家]
SPACE_CAPITAL = {
    "France": [0.0, 1.0], "Paris": [1.0, 0.0],
    "Italy": [0.0, 1.0], "Rome": [1.0, 0.0],
}


def show(title, vocab, result, exclude):
    top2 = nearest(vocab, result, exclude)[:2]
    print(title)
    for score, name in top2:
        print("  %.3f  %s" % (score, name))
    print()


if __name__ == "__main__":
    r = add(sub(SPACE_GENDER["king"], SPACE_GENDER["man"]), SPACE_GENDER["woman"])
    show("类比1 king - man + woman ≈ ?", SPACE_GENDER, r, {"king", "man", "woman"})

    r = add(sub(SPACE_TENSE["walking"], SPACE_TENSE["walked"]), SPACE_TENSE["swam"])
    show("类比2 walking - walked + swam ≈ ?", SPACE_TENSE, r, {"walking", "walked", "swam"})

    r = add(sub(SPACE_CAPITAL["Paris"], SPACE_CAPITAL["France"]), SPACE_CAPITAL["Italy"])
    show("类比3 Paris - France + Italy ≈ ?", SPACE_CAPITAL, r, {"Paris", "France", "Italy"})

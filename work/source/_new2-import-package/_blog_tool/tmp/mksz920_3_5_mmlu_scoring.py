# -*- coding: utf-8 -*-
"""选择题的两种判分方式：精确匹配 vs 概率比较（纯标准库，玩具模拟）。

场景对应 MMLU 这类选择题评测：正确答案是 D。
两个玩具模型的"下一个 token 概率分布"均为模拟值（显式声明）：
- 模型X：最喜欢输出的词是 Zygote，但在 A/B/C/D 里 D 的概率最大；
- 模型Y：B 的概率最大。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

OPTION_TOKENS = ["A", "B", "C", "D"]
CORRECT = "D"

# 玩具模型给出的"下一个 token 概率分布"（模拟值，总和为 1）
MODEL_X = {"Zygote": 0.40, "D": 0.30, "A": 0.12, "B": 0.10, "C": 0.08}
MODEL_Y = {"B": 0.45, "A": 0.20, "D": 0.15, "C": 0.12, "Zygote": 0.08}


def score_exact(output):
    """方式一：精确匹配——模型直接输出 D 才算对。"""
    return output == CORRECT


def score_by_probability(dist):
    """方式二：概率比较——只要 D 在四个选项 token 中概率最大就算对。"""
    best_option = max(OPTION_TOKENS, key=lambda t: dist[t])
    return best_option == CORRECT


def report(name, dist, free_output):
    exact = score_exact(free_output)
    prob = score_by_probability(dist)
    print("%s：自由生成=%r，P(D)=%.2f，四个选项中最大的是 %s" % (
        name, free_output, dist["D"],
        max(OPTION_TOKENS, key=lambda t: dist[t])))
    print("  精确匹配判分：%s" % ("答对" if exact else "答错"))
    print("  概率比较判分：%s" % ("答对" if prob else "答错"))
    print("-" * 56)


if __name__ == "__main__":
    report("模型X", MODEL_X, "Zygote")
    report("模型Y", MODEL_Y, "B")

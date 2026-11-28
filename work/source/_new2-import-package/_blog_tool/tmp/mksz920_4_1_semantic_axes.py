# -*- coding: utf-8 -*-
"""把 embedding 理解为「语义坐标系」：好模型 vs 差模型对照（纯标准库）。

说明：以下向量是手工构造的示意值（真实 embedding 由模型从语料中学出），
维度含义为直观演示而设——0 维=假期语义强度，1 维=报销语义强度，2 维=考勤
语义强度。对比两套向量：语义区分度好的模型 vs 维度含义混乱的模型。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(x * x for x in b) ** 0.5
    return dot / (na * nb) if na and nb else 0.0


# 好模型：语义各归其位（维度0=假期, 1=报销, 2=考勤）
GOOD = {
    "年假制度": [0.90, 0.10, 0.30],
    "报销制度": [0.10, 0.90, 0.20],
    "考勤制度": [0.20, 0.10, 0.95],
}
# 差模型：把假期语义错编进了考勤维度
BAD = {
    "年假制度": [0.10, 0.10, 0.90],
    "报销制度": [0.10, 0.90, 0.10],
    "考勤制度": [0.20, 0.10, 0.95],
}

QUERY = [0.85, 0.20, 0.15]  # 查询「入职满一年，带薪假有几天」的向量（示意）


def rank(title, space):
    print(title)
    scored = sorted(((cosine(QUERY, v), k) for k, v in space.items()), reverse=True)
    for score, name in scored:
        print("  %.3f  %s" % (score, name))
    print()


if __name__ == "__main__":
    print("查询向量（示意）：", QUERY, "—— 查询意图：问带薪假期天数")
    print()
    rank("好模型的相似度排序：", GOOD)
    rank("差模型的相似度排序：", BAD)

# -*- coding: utf-8 -*-
"""对比学习三元组机制的玩具实现（纯标准库，模拟）。

模拟声明：真实 GTE/BGE 用神经网络梯度训练，这里用最朴素的几何更新模拟
对比学习的目标——相关文本向量互相拉近，不相关文本互相推远：
- 正例 A：每步向 Q 靠近一半距离（A <- A + lr*(Q-A)）；
- 负例 I：每步向 Q 反方向推开（I <- I - lr*(Q-I)）。
展示 mean pooling 生成句子向量 + 三元组迭代中两个余弦相似度的变化。
"""

import io
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")


def mean_pool(token_vecs):
    """GTE 的 pooling 操作：句子中所有 token 向量求均值 = 句子向量。"""
    n = len(token_vecs)
    return [sum(v[d] for v in token_vecs) / n for d in range(len(token_vecs[0]))]


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(x * x for x in b) ** 0.5
    return dot / (na * nb) if na and nb else 0.0


TOKENS_A = [[0.9, 0.1, 0.0], [0.8, 0.2, 0.1], [0.7, 0.3, 0.0]]  # 句A的token向量
TOKENS_B = [[0.85, 0.15, 0.10], [0.70, 0.25, 0.15], [0.75, 0.30, 0.10]]  # 句B（与A相近）


def train_triplet(q, a, i_, epochs=5, lr=0.5):
    print("初始相似度：cos(Q,A+)=%.4f  cos(Q,I-)=%.4f" % (cosine(q, a), cosine(q, i_)))
    for step in range(1, epochs + 1):
        a = [x + lr * (y - x) for x, y in zip(a, q)]   # 正例：向 Q 拉近
        i_ = [x - lr * (y - x) for x, y in zip(i_, q)]  # 负例：向 Q 推远
        print("第%d轮：cos(Q,A+)=%.4f  cos(Q,I-)=%.4f"
              % (step, cosine(q, a), cosine(q, i_)))
    return a, i_


if __name__ == "__main__":
    a_vec = mean_pool(TOKENS_A)
    b_vec = mean_pool(TOKENS_B)
    print("mean pooling：句A向量=%s，句B向量=%s，两者 cos=%.4f"
          % ([round(x, 3) for x in a_vec], [round(x, 3) for x in b_vec],
             cosine(a_vec, b_vec)))
    print("-" * 56)
    Q = [0.8, 0.2, 0.1]     # 锚（查询）
    A_POS = [0.3, 0.8, 0.4]  # 正例：与 Q 相关
    I_NEG = [0.7, 0.3, 0.2]  # 负例：与 Q 不相关（初始却很接近，需要推开）
    train_triplet(Q, A_POS, I_NEG)

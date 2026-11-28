# -*- coding: utf-8 -*-
"""temperature / top_k / top_p 三个采样参数的纯标准库演示。

softmax_T(z)_j = exp(z_j/T) / sum_i exp(z_i/T)（减去最大值防溢出，结果等价）；
top_k：候选 token 个数固定为 k；top_p：按累积概率截断，候选个数动态。
抽样用固定种子的随机数发生器，结果可复现。
"""

import io
import math
import random
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

LOGITS = [2.0, 1.0, 0.1]  # 进入 softmax 之前的模型输出（课程演示用的三个数值）
TOKENS = ["T0", "T1", "T2"]


def softmax(logits, temperature=1.0):
    z = [x / temperature for x in logits]
    m = max(z)
    exps = [math.exp(x - m) for x in z]
    s = sum(exps)
    return [e / s for e in exps]


def show_softmax():
    for t in (1.0, 0.1, 10.0):
        probs = softmax(LOGITS, t)
        print("temperature=%-4s -> %s" % (t, ["%.3f" % p for p in probs]))


def top_k_sample(probs, k, seed=42, n=6):
    """前 k 个最大概率 token 里随机挑一个；k=1 时永远输出最高概率 token。"""
    order = sorted(range(len(probs)), key=lambda i: -probs[i])
    cand = order[:k]
    total = sum(probs[i] for i in cand)
    rng = random.Random(seed)
    samples = []
    for _ in range(n):
        r = rng.random() * total
        acc = 0.0
        for i in cand:
            acc += probs[i]
            if r <= acc:
                samples.append(TOKENS[i])
                break
    return samples


def top_p_sample(probs, p, seed=42, n=6):
    """按累积概率截断：候选个数动态，累计到 p 即停。"""
    order = sorted(range(len(probs)), key=lambda i: -probs[i])
    cand, acc = [], 0.0
    for i in order:
        cand.append(i)
        acc += probs[i]
        if acc >= p:
            break
    rng = random.Random(seed)
    samples = []
    for _ in range(n):
        r = rng.random() * acc
        a = 0.0
        for i in cand:
            a += probs[i]
            if r <= a:
                samples.append(TOKENS[i])
                break
    return cand, samples


if __name__ == "__main__":
    print("原始 logits:", LOGITS)
    show_softmax()
    print()
    probs = softmax(LOGITS, 1.0)
    print("top_k  k=1 ->", top_k_sample(probs, k=1))
    print("top_k  k=2 ->", top_k_sample(probs, k=2))
    cand, samples = top_p_sample(probs, 0.5)
    print("top_p  p=0.5 候选=%s ->" % cand, samples)
    cand, samples = top_p_sample(probs, 0.9)
    print("top_p  p=0.9 候选=%s ->" % cand, samples)

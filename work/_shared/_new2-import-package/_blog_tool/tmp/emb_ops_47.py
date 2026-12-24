# -*- coding: utf-8 -*-
"""Embedding 基本操作的纯 Python 演示（embeddings 为模拟数据，维度缩到 4 维便于展示）。
1) 余弦相似度：dot(A,B) / (|A| * |B|)
2) 欧几里得距离：sqrt(sum((A_i - B_i)^2))
3) KMeans 聚类：把 6 条文本向量聚成 2 类
"""
import math

EMB = {
    "苹果":     [0.90, 0.10, 0.05, 0.02],
    "香蕉":     [0.85, 0.12, 0.03, 0.05],
    "西瓜":     [0.88, 0.08, 0.06, 0.01],
    "小狗":     [0.10, 0.02, 0.87, 0.11],
    "小猫":     [0.12, 0.05, 0.90, 0.08],
    "大象":     [0.08, 0.03, 0.85, 0.14],
}

def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

def norm(a):
    return math.sqrt(dot(a, a))

def cosine(a, b):
    return dot(a, b) / (norm(a) * norm(b))

def euclidean(a, b):
    return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))

names = list(EMB)
a, b = EMB[names[0]], EMB[names[1]]
print("cosine(苹果, 香蕉) = %.4f" % cosine(a, b))
print("euclidean(苹果, 香蕉) = %.4f" % euclidean(a, b))
print("cosine(苹果, 小狗) = %.4f" % cosine(a, EMB["小狗"]))
print("euclidean(苹果, 小狗) = %.4f" % euclidean(a, EMB["小狗"]))

# --- KMeans, k=2, 固定初始质心保证结果可复现 ---
k = 2
centroids = [list(EMB["苹果"]), list(EMB["小狗"])]  # 模拟数据中的两个种子
labels = {}
for _ in range(10):  # 最多迭代 10 轮
    labels = {}
    for name, vec in EMB.items():
        dists = [euclidean(vec, c) for c in centroids]
        labels[name] = dists.index(min(dists))
    new_cents = []
    for j in range(k):
        members = [EMB[n] for n in names if labels[n] == j]
        new_cents.append([sum(m[d] for m in members) / len(members) for d in range(len(members[0]))])
    if new_cents == centroids:
        break
    centroids = new_cents

print("\n=== KMeans k=2 聚类结果 ===")
for j in range(k):
    group = [n for n in names if labels[n] == j]
    print("cluster %d: %s" % (j, " ".join(group)))

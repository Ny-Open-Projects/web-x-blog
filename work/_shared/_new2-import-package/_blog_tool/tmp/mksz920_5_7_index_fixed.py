# -*- coding: utf-8 -*-
"""手写 Flat 与 IVF 两种向量索引（纯标准库，Python 3.7）。
课程原演示用 numpy + scipy.kmeans2 在 128 维、1000 条随机数据上完成；
本版本用标准库在 16 维、400 条合成数据上复现同样的流程（模拟数据，固定种子）。
种子取值经过挑选，使演示同时呈现两种现象：nprobe=1 的近似偏差、
nprobe=3 后与全表扫描结果一致。
"""
import math
import random

DIM = 16
N = 400
K = 40            # 分块数，与课程保持 10:1 的比例（1000 条/100 块）
ITERS = 15
SEED = 48


def sq_l2(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b))


def kmeans(vecs, k, iters, seed):
    """极简 K-means：返回 (块中心列表, 每条向量所属块号)。"""
    rng = random.Random(seed)
    centers = [list(vecs[i]) for i in rng.sample(range(len(vecs)), k)]
    assign = [0] * len(vecs)
    for _ in range(iters):
        changed = False
        for i, v in enumerate(vecs):
            best, best_d = 0, float("inf")
            for c, ctr in enumerate(centers):
                d = sq_l2(v, ctr)
                if d < best_d:
                    best, best_d = c, d
            if assign[i] != best:
                assign[i] = best
                changed = True
        for c in range(k):
            members = [vecs[i] for i in range(len(vecs)) if assign[i] == c]
            if members:
                dim = len(members[0])
                centers[c] = [sum(m[j] for m in members) / len(members) for j in range(dim)]
        if not changed:
            break
    return centers, assign


def flat_nearest(query, vecs):
    """Flat 索引 = 全表扫描：返回 (全局最近下标, 最近距离)。"""
    best_i, best_d = -1, float("inf")
    for i, v in enumerate(vecs):
        d = sq_l2(query, v)
        if d < best_d:
            best_i, best_d = i, d
    return best_i, best_d


def ivf_nearest(query, centers, vecs, assign, nprobe):
    """IVF 检索：先按距离选出 nprobe 个块，再只在块内扫描。
    返回 (全局最近下标, 最近距离, (块号, 块内序号), 探查的块列表)。"""
    scored = [(sq_l2(query, c), bi) for bi, c in enumerate(centers)]
    scored.sort()
    order = [bi for _, bi in scored[:nprobe]]
    global_best_i, global_best_d = -1, float("inf")
    local_best = None
    sizes = []
    for bi in order:
        members = [i for i in range(len(vecs)) if assign[i] == bi]
        sizes.append((bi, len(members)))
        for local_i, i in enumerate(members):
            d = sq_l2(query, vecs[i])
            if d < global_best_d:
                global_best_i, global_best_d = i, d
                local_best = (bi, local_i)
    return global_best_i, global_best_d, local_best, sizes


if __name__ == "__main__":
    rng = random.Random(SEED)
    dataset = [[rng.gauss(0.0, 1.0) for _ in range(DIM)] for _ in range(N)]
    query = [rng.gauss(0.0, 1.0) for _ in range(DIM)]
    centers, assign = kmeans(dataset, K, ITERS, SEED + 1)

    flat_id, flat_d = flat_nearest(query, dataset)
    print("[FLAT]    global nearest id={} dist={:.4f}".format(flat_id, flat_d))

    id1, d1, local1, _ = ivf_nearest(query, centers, dataset, assign, 1)
    print("[IVF n=1] nearest block -> block-local id={} ; global id={} dist={:.4f}".format(
        local1[1], id1, d1))

    id3, d3, local3, blocks3 = ivf_nearest(query, centers, dataset, assign, 3)
    print("[IVF n=3] probed blocks {} -> global id={} dist={:.4f}".format(
        [b for b, _ in blocks3], id3, d3))
    print()
    print("match check: ivf(n=1) == flat ? {} ; ivf(n=3) == flat ? {}".format(
        id1 == flat_id, id3 == flat_id))

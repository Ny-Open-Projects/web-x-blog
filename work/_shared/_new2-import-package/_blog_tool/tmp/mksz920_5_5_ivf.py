# -*- coding: utf-8 -*-
"""Mini-IVF demo (pure stdlib, Python 3.7): build an IVF index with a
hand-written K-means, then compare FLAT (brute force) vs IVF search on
  1) similarity computations per query (cost)
  2) recall@5 vs the exact FLAT answer (approximation, nprobe effect)
Synthetic 8-dim vectors, seeded => reproducible. Simulated data, declared.
"""
import math
import random

DIM = 8
N = 600          # vectors in the collection
K = 6            # IVF blocks (cluster count)
TOP_K = 5
N_QUERIES = 20
SEED = 42


def make_vectors(n, dim, seed):
    rng = random.Random(seed)
    vecs = []
    for _ in range(n):
        v = [rng.uniform(-1.0, 1.0) for _ in range(dim)]
        norm = math.sqrt(sum(x * x for x in v))
        vecs.append([x / norm for x in v])
    return vecs


def sq_l2(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b))


def kmeans(vecs, k, iters, seed):
    """Tiny K-means: returns (centers, assignment). Squared-L2 metric."""
    rng = random.Random(seed)
    centers = [list(vecs[i]) for i in rng.sample(range(len(vecs)), k)]
    assign = [0] * len(vecs)
    for _ in range(iters):
        # assignment step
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
        # update step
        for c in range(k):
            members = [vecs[i] for i in range(len(vecs)) if assign[i] == c]
            if members:
                dim = len(members[0])
                centers[c] = [sum(m[j] for m in members) / len(members) for j in range(dim)]
        if not changed:
            break
    sizes = [assign.count(c) for c in range(k)]
    return centers, assign, sizes


def search_flat(query, vecs, top_k):
    """Brute force: returns (top-k ids, ops). ops = number of distance computations."""
    scored = []
    ops = 0
    for i, v in enumerate(vecs):
        scored.append((sq_l2(query, v), i))
        ops += 1
    scored.sort()
    return [i for _, i in scored[:top_k]], ops


def search_ivf(query, centers, vecs, assign, nprobe, top_k):
    """IVF search: probe nprobe nearest block centers, scan inside blocks only."""
    ops = 0
    block_scores = []
    for c, ctr in enumerate(centers):
        block_scores.append((sq_l2(query, ctr), c))
        ops += 1
    block_scores.sort()
    probed = [c for _, c in block_scores[:nprobe]]
    scored = []
    for i, v in enumerate(vecs):
        if assign[i] in probed:
            scored.append((sq_l2(query, v), i))
            ops += 1
    scored.sort()
    return [i for _, i in scored[:top_k]], ops


if __name__ == "__main__":
    vecs = make_vectors(N, DIM, SEED)
    centers, assign, sizes = kmeans(vecs, K, iters=20, seed=SEED + 1)
    print("collection={} dim={} blocks={} block sizes={} (sum={})".format(
        N, DIM, K, sizes, sum(sizes)))
    rng = random.Random(SEED + 2)
    queries = []
    for _ in range(N_QUERIES):
        q = [rng.uniform(-1.0, 1.0) for _ in range(DIM)]
        norm = math.sqrt(sum(x * x for x in q))
        queries.append([x / norm for x in q])

    print()
    print("top-{} comparison over {} queries:".format(TOP_K, N_QUERIES))
    print("{:>7} {:>18} {:>12}".format("method", "avg dist computations", "avg recall@{}".format(TOP_K)))

    total_flat_ops = 0
    flat_topk_sets = []
    for q in queries:
        ids, ops = search_flat(q, vecs, TOP_K)
        total_flat_ops += ops
        flat_topk_sets.append(set(ids))
    print("{:>7} {:>18.1f} {:>12}".format("flat", total_flat_ops / N_QUERIES, "100.0%"))

    for nprobe in (1, 2, 3):
        total_ops = 0
        recall_sum = 0.0
        for qi, q in enumerate(queries):
            ids, ops = search_ivf(q, centers, vecs, assign, nprobe, TOP_K)
            total_ops += ops
            recall_sum += len(set(ids) & flat_topk_sets[qi]) / float(TOP_K)
        print("{:>7} {:>18.1f} {:>11.1f}%".format(
            "ivf(n={})".format(nprobe), total_ops / N_QUERIES, recall_sum / N_QUERIES * 100.0))

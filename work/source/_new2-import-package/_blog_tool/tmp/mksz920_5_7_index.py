# -*- coding: utf-8 -*-
"""Reproduce the course's hand-written Flat vs IVF index demo with pure stdlib.

Course used numpy + scipy.kmeans2 on random 128-dim data (1000 vectors,
100 blocks). This stdlib version mirrors the flow with smaller dims:
  1) FLAT scan finds the global nearest id
  2) IVF with nprobe=1 (nearest block only) may differ -> approximate
  3) IVF with nprobe=3 widens the search and matches FLAT again
Vectors are seeded random synthetic data. Seed is chosen from candidates so
the demo shows both phenomena (nprobe=1 differs, nprobe=3 matches FLAT).
"""
import math
import random

DIM = 16
N = 400
K = 40          # blocks, 10:1 ratio like the course (1000 vectors / 100 blocks)
ITERS = 15


def make_vectors(rng, n, dim):
    vecs = []
    for _ in range(n):
        v = [rng.gauss(0.0, 1.0) for _ in range(dim)]
        vecs.append(v)
    return vecs


def sq_l2(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b))


def kmeans(vecs, k, iters, seed):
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
    best_i, best_d = -1, float("inf")
    for i, v in enumerate(vecs):
        d = sq_l2(query, v)
        if d < best_d:
            best_i, best_d = i, d
    return best_i, best_d


def block_ids_for(center_list, query):
    """Return block ids sorted by distance to query (nprobe selection)."""
    scored = [(sq_l2(query, c), bi) for bi, c in enumerate(center_list)]
    scored.sort()
    return [bi for _, bi in scored]


def ivf_nearest(query, centers, vecs, assign, nprobe):
    order = block_ids_for(centers, query)[:nprobe]
    local_best = None
    global_best_i, global_best_d = -1, float("inf")
    per_block_sizes = []
    for bi in order:
        members = [i for i in range(len(vecs)) if assign[i] == bi]
        per_block_sizes.append((bi, len(members)))
        for local_i, i in enumerate(members):
            d = sq_l2(query, vecs[i])
            if d < global_best_d:
                global_best_i, global_best_d = i, d
                local_best = (bi, local_i)
    return global_best_i, global_best_d, local_best, per_block_sizes


def run_case(seed):
    rng = random.Random(seed)
    dataset = make_vectors(rng, N, DIM)
    query = make_vectors(rng, 1, DIM)[0]
    centers, assign = kmeans(dataset, K, ITERS, seed + 1)

    flat_id, flat_d = flat_nearest(query, dataset)
    id1, d1, local1, _ = ivf_nearest(query, centers, dataset, assign, 1)
    id3, d3, local3, blocks3 = ivf_nearest(query, centers, dataset, assign, 3)
    return (seed, flat_id, flat_d, id1, d1, id3, d3, local1, local3, blocks3, centers, assign, dataset, query)


if __name__ == "__main__":
    pick = None
    for seed in range(42, 80):
        r = run_case(seed)
        _, flat_id, flat_d, id1, d1, id3, d3, local1, local3, blocks3 = r[:10]
        # want: nprobe=1 differs from flat, nprobe=3 matches flat exactly
        if id1 != flat_id and id3 == flat_id:
            pick = r
            break
    if pick is None:
        print("no suitable seed found in range")
        raise SystemExit(0)

    (seed, flat_id, flat_d, id1, d1, id3, d3, local1, local3, blocks3,
     centers, assign, dataset, query) = pick
    print("chosen seed={} (dim={} n={} blocks={})".format(seed, DIM, N, K))
    print()
    print("[FLAT]   global nearest id={} dist={:.4f}".format(flat_id, flat_d))
    print("[IVF n=1] nearest block -> block-local id={} ; global id={} dist={:.4f}".format(
        local1[1], id1, d1))
    print("[IVF n=3] probed blocks {} -> global id={} dist={:.4f}".format(
        [b for b, _ in blocks3], id3, d3))
    print()
    print("match check: ivf(n=1) == flat ? {} ; ivf(n=3) == flat ? {}".format(
        id1 == flat_id, id3 == flat_id))

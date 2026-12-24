# -*- coding: utf-8 -*-
"""Throughput/latency benchmark demo (pure stdlib, Python 3.7).

Simulated workload: brute-force cosine search over N synthetic vectors.
Shows: per-query latency grows linearly with N, so sustainable QPS drops
the same way. This is exactly what a stress test reveals about a vector
database backend.
"""
import math
import random
import time

DIM = 8
SEED = 42


def make_vectors(n, dim, seed):
    """Synthetic vectors, uniformly random, L2-normalized (deterministic via seed)."""
    rng = random.Random(seed)
    vecs = []
    for _ in range(n):
        v = [rng.uniform(-1.0, 1.0) for _ in range(dim)]
        norm = math.sqrt(sum(x * x for x in v))
        vecs.append([x / norm for x in v])
    return vecs


def brute_force_search(query, vecs):
    """Return best cosine similarity via full scan (higher is closer)."""
    best = -2.0
    for v in vecs:
        s = 0.0
        for a, b in zip(query, v):
            s += a * b
        if s > best:
            best = s
    return best


def benchmark(n_vecs, n_queries, dim=DIM):
    vecs = make_vectors(n_vecs, dim, SEED)
    rng = random.Random(SEED + 1)
    queries = []
    for _ in range(n_queries):
        q = [rng.uniform(-1.0, 1.0) for _ in range(dim)]
        norm = math.sqrt(sum(x * x for x in q))
        queries.append([x / norm for x in q])

    t0 = time.perf_counter()
    for q in queries:
        brute_force_search(q, vecs)
    elapsed = time.perf_counter() - t0

    per_query_ms = elapsed / n_queries * 1000.0
    qps = n_queries / elapsed
    return per_query_ms, qps


if __name__ == "__main__":
    print("brute-force cosine scan benchmark (dim={}, single process, synthetic data)".format(DIM))
    print("{:>10} {:>12} {:>12} {:>14}".format("N vectors", "queries", "avg ms/query", "est. QPS"))
    for n in (1000, 5000, 20000, 80000):
        ms, qps = benchmark(n, n_queries=50)
        print("{:>10} {:>12} {:>12.3f} {:>14.1f}".format(n, 50, ms, qps))

# -*- coding: utf-8 -*-
"""Two similarity metrics side by side (pure stdlib, Python 3.7).

Part 1: length invariance - same direction, different magnitude:
        cosine unchanged, euclidean distance explodes.
Part 2: rank the same simulated docs (same vectors as lesson 5-1/5-2)
        by euclidean distance and by cosine similarity.
Vectors are hand-made simulated data (real embeddings are 768+ dims).
"""
import math

DOCS = [
    {"id": "d1", "text": "annual leave policy: 5 paid days after one year", "vec": [0.9, 0.1, 0.2, 0.0]},
    {"id": "d2", "text": "reimbursement needs invoice and manager approval", "vec": [0.1, 0.9, 0.3, 0.0]},
    {"id": "d3", "text": "business trip allowance covers hotel and transport", "vec": [0.2, 0.7, 0.1, 0.4]},
    {"id": "d4", "text": "server room access requires security clearance", "vec": [0.0, 0.2, 0.1, 0.9]},
    {"id": "d5", "text": "overtime pay follows labor law rules", "vec": [0.7, 0.2, 0.0, 0.1]},
]

QUERY = [0.9, 0.0, 0.1, 0.0]
QUERY_TEXT = "query: annual leave question, vector [0.9, 0.0, 0.1, 0.0]"


def sq_l2(a, b):
    """squared euclidean distance: sum of squared element differences."""
    return sum((x - y) ** 2 for x, y in zip(a, b))


def euclidean(a, b):
    return math.sqrt(sq_l2(a, b))


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb)


if __name__ == "__main__":
    print("=== part 1: same direction, scaled 3x longer ===")
    a = [0.9, 0.1, 0.2, 0.0]
    for scale in (1, 3):
        v = [x * scale for x in a]
        print("scale={} euclidean={:.4f} cosine={:.4f}".format(scale, euclidean(v, QUERY), cosine(v, QUERY)))

    print()
    print("=== part 2: rank 5 docs by both metrics ({}) ===".format(QUERY_TEXT))
    print("{:>4} {:>10} {:>12} {:>10}".format("id", "euclidean", "cosine", "sq_l2"))
    for d in DOCS:
        print("{:>4} {:>10.4f} {:>12.4f} {:>10.4f}".format(
            d["id"], euclidean(d["vec"], QUERY), cosine(d["vec"], QUERY), sq_l2(d["vec"], QUERY)))

    by_euc = sorted(DOCS, key=lambda d: euclidean(d["vec"], QUERY))
    by_cos = sorted(DOCS, key=lambda d: -cosine(d["vec"], QUERY))
    print("top-3 by euclidean (ascending):  ", " ".join(d["id"] for d in by_euc[:3]))
    print("top-3 by cosine    (descending): ", " ".join(d["id"] for d in by_cos[:3]))

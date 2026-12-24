# -*- coding: utf-8 -*-
"""High-availability math + failover simulation (pure stdlib, Python 3.7).

Part 1: availability arithmetic
  - 3 services in series at 99.9% each (no redundancy)
  - same 3 services, each backed by 2 replicas (parallel redundancy)
  - converted to estimated annual downtime minutes
Part 2: failover simulation
  - round-robin over 3 replicas, replica node2 goes down mid-stream
  - single-node baseline fails all requests during outage
Probabilities are a modeling assumption (declared), the arithmetic is exact.
"""
import itertools


def series_availability(probs):
    """All components must be up: product of their availabilities."""
    r = 1.0
    for p in probs:
        r *= p
    return r


def redundant(p, n=2):
    """n replicas in parallel: unavailable only if ALL replicas fail."""
    return 1.0 - (1.0 - p) ** n


def downtime_minutes_per_year(a):
    return (1.0 - a) * 365 * 24 * 60


BASE = 0.999  # single node: 99.9% availability (assumption)

print("=== part 1: availability arithmetic (single node = 99.9%) ===")
plain = series_availability([BASE] * 3)
backed = series_availability([redundant(BASE) for _ in range(3)])
print("3 services in series, no redundancy : {:.6f} ({:.4f}%)".format(plain, plain * 100))
print("  est. downtime/year : {:.1f} minutes ({:.2f} hours)".format(
    downtime_minutes_per_year(plain), downtime_minutes_per_year(plain) / 60))
print("3 services in series, 2 replicas each: {:.6f} ({:.4f}%)".format(backed, backed * 100))
print("  est. downtime/year : {:.1f} minutes".format(downtime_minutes_per_year(backed)))

print()
print("=== part 2: failover simulation (10 requests, round-robin) ===")
REPLICAS = ["node1", "node2", "node3"]
DOWN_AFTER = 4   # node2 breaks after request 4


def serve(request_no, nodes_alive):
    """Try nodes in round-robin order starting at request_no; return node or None."""
    order = [REPLICAS[(request_no + i) % len(REPLICAS)] for i in range(len(REPLICAS))]
    for node in order:
        if node in nodes_alive:
            return node
    return None


for scenario, alive in (
    ("single node (node2 only)", {"node2"}),
    ("3 replicas w/ failover  ", None),
):
    served, failed = [], 0
    for req in range(1, 11):
        if scenario.startswith("single"):
            alive_now = {"node2"} if req <= DOWN_AFTER else set()
        else:
            alive_now = set(REPLICAS) - ({"node2"} if req > DOWN_AFTER else set())
        node = serve(req, alive_now)
        if node:
            served.append("{}->{}".format(req, node))
        else:
            failed += 1
            served.append("{}->FAIL".format(req))
    print("{} : failed={}/10  [{}]".format(scenario, failed, ", ".join(served)))

# -*- coding: utf-8 -*-
"""Mini knowledge graph as triples + multi-hop queries (lesson 10-1).

Builds the lesson's example graph (Mona Lisa / Da Vinci / Louvre / Paris)
as (head, relation, tail) triples plus attribute dicts, then answers
one-hop and two-hop questions by walking the graph - stdlib only.
"""
TRIPLES = [
    (u"蒙娜丽莎", u"is painted by", u"达芬奇"),
    (u"蒙娜丽莎", u"is located in", u"卢浮宫"),
    (u"卢浮宫", u"is located in", u"巴黎"),
    (u"达芬奇", u"has lived in", u"巴黎"),
]
ATTRS = {
    u"蒙娜丽莎": {u"类型": u"艺术品", u"描述": u"文艺复兴时期肖像画"},
    u"达芬奇": {u"类型": u"人物", u"描述": u"文艺复兴画家"},
    u"卢浮宫": {u"类型": u"博物馆", u"描述": u"位于巴黎的博物馆"},
    u"巴黎": {u"类型": u"城市", u"描述": u"法国首都"},
}


def neighbors(entity, relation=None):
    """One-hop lookup: tails linked from entity (optionally by relation)."""
    return [(h, r, t) for (h, r, t) in TRIPLES
            if h == entity and (relation is None or r == relation)]


def two_hop(entity, rel1, rel2):
    """Two-hop lookup: entity -> rel1 -> X -> rel2 -> Y."""
    results = []
    for (_, _, mid) in neighbors(entity, rel1):
        for (_, _, tail) in neighbors(mid, rel2):
            results.append((mid, tail))
    return results


if __name__ == u"__main__":
    print("triples:")
    for h, r, t in TRIPLES:
        print("  ({} , {} , {})".format(h, r, t))
    print()
    q1 = u"Q1 蒙娜丽莎的作者是谁？"
    hops = neighbors(u"蒙娜丽莎", u"is painted by")
    print(q1)
    print("  A1: 1-hop -> {}".format(hops[0][2]))
    q2 = u"Q2 蒙娜丽莎的作者在哪里生活过？"
    hops2 = two_hop(u"蒙娜丽莎", u"is painted by", u"has lived in")
    print(q2)
    for mid, tail in hops2:
        print("  A2: 2-hop -> {} -> {}".format(mid, tail))
    q3 = u"Q3 蒙娜丽莎收藏在哪个城市？"
    hops3 = two_hop(u"蒙娜丽莎", u"is located in", u"is located in")
    print(q3)
    for mid, tail in hops3:
        print("  A3: 2-hop -> {} -> {}".format(mid, tail))
    print()
    print("attribute of 达芬奇:", ATTRS[u"达芬奇"])
    print("each answer took 1-2 exact-relation walks, no text ranking involved")

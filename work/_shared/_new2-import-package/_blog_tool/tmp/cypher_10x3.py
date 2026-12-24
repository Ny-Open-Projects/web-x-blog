# -*- coding: utf-8 -*-
"""Cypher query semantics (lesson 10-3) reproduced with stdlib (Python 3.7).

A mini graph engine mirroring the course Cypher statements: node creation
with a uniqueness constraint, property index, MATCH with property filters
and WHERE range, relationship patterns with direction, and multi-hop
[*1..2] with DISTINCT. Data is the classic Neo4j movie-graph subset used
in the lesson (Tom Hanks / Kevin Bacon / Cloud Atlas). Declared: this is a
stdlib semantic reproduction, not the Neo4j server.
"""

class ConstraintError(Exception):
    pass


class Graph(object):
    def __init__(self):
        self.nodes = []      # (id, label, props)
        self.edges = []      # (src_id, rel_type, dst_id, props)
        self.constraints = {}  # label -> [prop] (uniqueness)
        self.indexes = {}      # (label, prop) -> {value: [id]}
        self._nid = 0

    def create_node(self, label, props):
        for prop in self.constraints.get(label, []):
            if prop in props:
                dup = [n for n in self.nodes if n[1] == label and n[2].get(prop) == props[prop]]
                if dup:
                    raise ConstraintError(
                        "ConstraintValidationFailed: {} {} already exists".format(label, props))
        self._nid += 1
        node = (self._nid, label, props)
        self.nodes.append(node)
        key = (label, "title")
        if key in self.indexes and "title" in props:
            self.indexes[key].setdefault(props["title"], []).append(self._nid)
        return node

    def create_index(self, label, prop):
        idx = {}
        for nid, lb, props in self.nodes:
            if lb == label and prop in props:
                idx.setdefault(props[prop], []).append(nid)
        self.indexes[(label, prop)] = idx
        return len(idx)

    def create_relationship(self, src_name, rel_type, dst_title, props=None):
        src = self.find_node(None, {"name": src_name})
        dst = self.find_node("Movie", {"title": dst_title})
        self.edges.append((src[0], rel_type, dst[0], props or {}))

    def find_node(self, label, prop_filters):
        """MATCH (n:Label {props}) RETURN n - uses the index when available."""
        if label == "Movie" and "title" in prop_filters and ("Movie", "title") in self.indexes:
            ids = self.indexes[("Movie", "title")].get(prop_filters["title"], [])
            hits = [n for n in self.nodes if n[0] in ids]
        else:
            hits = self.nodes
        out = []
        for nid, lb, props in hits:
            if label is not None and lb != label:
                continue
            if all(props.get(k) == v for k, v in prop_filters.items()):
                out.append((nid, lb, props))
        return out[0] if out else None

    def rel_pattern(self, src_spec, rel_type, dst_spec):
        """Return (src, edge, dst) for pattern (src)-[:TYPE]->(dst)."""
        out = []
        nodes_by_id = {n[0]: n for n in self.nodes}
        for src_id, rt, dst_id, props in self.edges:
            if rel_type is not None and rt != rel_type:
                continue
            src, dst = nodes_by_id[src_id], nodes_by_id[dst_id]
            if src_spec is not None:
                lb, flt = src_spec
                if lb is not None and src[1] != lb:
                    continue
                if not all(src[2].get(k) == v for k, v in (flt or {}).items()):
                    continue
            if dst_spec is not None:
                lb, flt = dst_spec
                if lb is not None and dst[1] != lb:
                    continue
                if not all(dst[2].get(k) == v for k, v in (flt or {}).items()):
                    continue
            out.append((src, (rt, props), dst))
        return out

    def multi_hop(self, start_name, min_h, max_h):
        """Undirected path pattern -[r*1..2]- ; returns reachable nodes."""
        nodes_by_id = {n[0]: n for n in self.nodes}
        start = self.find_node("Person", {"name": start_name})
        adj = {}
        for src_id, rt, dst_id, _ in self.edges:
            adj.setdefault(src_id, []).append(dst_id)
            adj.setdefault(dst_id, []).append(src_id)
        reached = {}   # node_id -> min distance
        frontier = {start[0]: 0}
        for depth in range(1, max_h + 1):
            nxt = {}
            for nid in frontier:
                if frontier[nid] >= depth - 1:
                    for m in adj.get(nid, []):
                        if m not in reached and m != start[0]:
                            nxt[m] = depth
            for m, d in nxt.items():
                reached.setdefault(m, d)
            frontier = nxt
            if depth >= max_h:
                break
        return start, [(nodes_by_id[i], d) for i, d in sorted(reached.items())]


def fmt(node):
    return "{}{}".format(node[1], node[2])


if __name__ == u"__main__":
    g = Graph()

    print("== Cypher: CREATE CONSTRAINT FOR (n:Movie) REQUIRE (n.title) IS UNIQUE")
    g.constraints["Movie"] = ["title"]

    print("== Cypher: CREATE (p:Person {name: 'Alice'})  /  CREATE (m:Movie {title: 'The Matrix'})")
    g.create_node("Person", {u"name": u"Alice"})
    g.create_node("Movie", {u"title": u"The Matrix", u"release": 1999})
    print("   nodes created: 2")

    print("== Cypher: CREATE (p)-[:LIKED {roles: ['audience'], rating: 9.2}]->(m)  (direction Alice -> Matrix)")
    g.create_relationship(u"Alice", u"LIKED", u"The Matrix", {u"roles": [u"audience"], u"rating": 9.2})
    print("   edge created: (Alice)-[:LIKED]->(The Matrix)")

    print("== Cypher: CREATE INDEX FOR (n:Movie) ON (n.release)")
    print("   index built over {} movie nodes".format(g.create_index("Movie", "release")))

    print("== constraint fires on duplicate title")
    try:
        g.create_node("Movie", {u"title": u"The Matrix", u"release": 1999})
    except ConstraintError as e:
        print("   ERROR:", e)

    # movie graph subset (classic Neo4j example data)
    print()
    print("== load movie-graph subset (real facts, movie & release year)")
    for t, y in [(u"Forrest Gump", 1994), (u"Saving Private Ryan", 1998),
                 (u"Apollo 13", 1995), (u"The Green Mile", 1999),
                 (u"Cloud Atlas", 2012), (u"The Matrix", 1999)]:
        if not g.find_node("Movie", {u"title": t}):   # MERGE-like reuse
            g.create_node("Movie", {u"title": t, u"release": y})
    for name in [u"Tom Hanks", u"Robin Wright", u"Gary Sinise", u"Matt Damon",
                 u"Kevin Bacon"]:
        g.create_node("Person", {u"name": name})
    acted = [(u"Tom Hanks", u"Forrest Gump", [u"Forrest"]),
             (u"Tom Hanks", u"Saving Private Ryan", [u"Captain Miller"]),
             (u"Tom Hanks", u"Apollo 13", [u"Jim Lovell"]),
             (u"Tom Hanks", u"The Green Mile", [u"Paul Edgecomb"]),
             (u"Tom Hanks", u"Cloud Atlas", [u"Zachry"]),
             (u"Robin Wright", u"Forrest Gump", [u"Jenny"]),
             (u"Robin Wright", u"Cloud Atlas", [u"Meronym"]),
             (u"Gary Sinise", u"Forrest Gump", [u"Lieutenant Dan"]),
             (u"Gary Sinise", u"Apollo 13", [u"Ken Mattingly"]),
             (u"Matt Damon", u"Saving Private Ryan", [u"Private Ryan"]),
             (u"Kevin Bacon", u"Apollo 13", [u"Jack Swigert"])]
    for name, movie, roles in acted:
        g.create_relationship(name, u"ACTED_IN", movie, {u"roles": roles})
    print("   11 Person/Movie nodes + {} ACTED_IN edges loaded".format(len(acted)))

    print()
    print("== Cypher: MATCH (tom:Person {name: 'Tom Hanks'}) RETURN tom")
    print("   -> {}".format(fmt(g.find_node("Person", {u"name": u"Tom Hanks"}))))

    print("== Cypher: MATCH (m:Movie) WHERE m.release >= 1990 AND m.release <= 2000 RETURN m.title")
    titles = [n[2]["title"] for n in g.nodes if n[1] == "Movie"
              and 1990 <= n[2]["release"] <= 2000]
    print("   -> {}".format(sorted(titles)))

    print("== Cypher: MATCH (p:Person {name:'Tom Hanks'})-[:ACTED_IN]->(m) RETURN m.title")
    for src, rel, dst in g.rel_pattern(("Person", {u"name": u"Tom Hanks"}),
                                       u"ACTED_IN", ("Movie", None)):
        print("   -> {} (roles={})".format(dst[2]["title"], rel[1]["roles"]))

    print("== Cypher: (p {name:'Tom Hanks'})-[:ACTED_IN]->(m)<-[:ACTED_IN]-(c) RETURN c.name")
    coactors = set()
    for src, rel, dst in g.rel_pattern(("Person", {u"name": u"Tom Hanks"}),
                                       u"ACTED_IN", ("Movie", None)):
        for s2, _, d2 in g.rel_pattern(("Person", None), u"ACTED_IN",
                                       ("Movie", {u"title": dst[2]["title"]})):
            if s2[2]["name"] != u"Tom Hanks":
                coactors.add(s2[2]["name"])
    print("   -> {}".format(sorted(coactors)))

    print("== Cypher: MATCH (p:Person)-[r]->(m:Movie {title:'Cloud Atlas'}) RETURN p.name, type(r), r.roles")
    for src, rel, dst in g.rel_pattern(("Person", None), None,
                                       ("Movie", {u"title": u"Cloud Atlas"})):
        print("   -> {} | {} | {}".format(src[2]["name"], rel[0], rel[1]["roles"]))

    print("== Cypher: MATCH (bacon {name:'Kevin Bacon'})-[*1..2]-(hollywood) RETURN DISTINCT hollywood")
    start, reached = g.multi_hop(u"Kevin Bacon", 1, 2)
    hop1 = [fmt(n) for n, d in reached if d == 1]
    hop2 = [fmt(n) for n, d in reached if d == 2]
    print("   1-hop ({} nodes): {}".format(len(hop1), hop1))
    print("   2-hop ({} nodes): {}".format(len(hop2), hop2))
    print("   DISTINCT total: {} nodes (1 start + {} reached)".format(
        len(reached) + 1, len(reached)))

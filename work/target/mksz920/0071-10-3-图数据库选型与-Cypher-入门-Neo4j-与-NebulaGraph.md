---
disableNunjucks: true
title: "图数据库选型与 Cypher 入门：Neo4j 与 NebulaGraph"
date: 2026-11-22 11:20:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 图数据库选型与 Cypher 入门：Neo4j 与 NebulaGraph

10-2 节看清了金融智库数据的两副面孔：新闻文本要抽取，投资记录是 JSON，它们都不是现成的三元组。把它们转成三元组之后，下一个问题是：**图结构存到哪、怎么操作？**这一节给出答案：两款典型的图数据库 Neo4j 与 NebulaGraph 的对比与选型，以及本章实战采用的 Neo4j 的安装方式和 Cypher 查询语言入门。读完这一节，下一节动手建图时用到的每条 Cypher 语句你都能读懂。

## 两款图数据库：选型逻辑似曾相识

**Neo4j** 是高性能的 NoSQL 图数据库，支持 Cypher 查询语言，适合处理复杂关系数据。**NebulaGraph** 则是为超大规模而生的分布式图数据库，能处理千亿节点、万亿条边的超大数据集，并保持毫秒级查询延迟。

看过第 5 章向量数据库选型的读者会发现这组对比眼熟：课程给的类比是 **Neo4j 之于图数据库，就像 Chroma 之于向量数据库（轻量、小规模利器）；NebulaGraph 就像 Milvus（原生分布式、扛超大规模）**。两款产品逐项对比：

| 维度 | NebulaGraph | Neo4j |
|---|---|---|
| 数据模型 | 节点、边、属性表示实体及关系 | 节点、边、属性表示实体及关系 |
| 分布式能力 | 原生分布式，水平扩展应对大数据量、高并发 | 最初非分布式设计，后期通过集群模式实现水平扩展 |
| 事务支持 | 支持事务处理，保证数据一致性和可靠性 | 支持完整 ACID 规则，保证数据可靠性和一致性 |
| 查询语言 | GQL，过程式语言，类 SQL，适合复杂图查询 | Cypher，声明式语言，易学且能表达丰富复杂查询 |

选型结论与向量库那次如出一辙：**数据集不大（千万级以下）→ 选 Neo4j**，它在小规模数据集上表现出色，图形化工具丰富、Cypher 易于上手，可视化和查询都方便；**数据集超过亿级、访问频繁 → 选 NebulaGraph**，它的导入效率和特定类型的图查询表现突出。本章案例数据量不大，采用 **Neo4j** 讲解存储与操作。

## Neo4j 的安装与图形界面

从 Neo4j 的名字就能看出它的底层是 Java 开发的（后缀 `4j` 是 Java 生态常见的命名方式，比如 log4j），所以安装前必须先装 JDK，OpenJDK 或 Oracle JDK 都可以，选 JDK 17 即可。数据库本体选**社区版**（商用版之外的免费版本），本章案例使用的版本是 **Neo4j 5.23**。安装包下载解压即用，通过 `neo4j` 可执行命令管理服务：

```bash
neo4j start     # 启动数据库服务
neo4j stop      # 停止数据库服务
```

从 4 代开始 Neo4j 提供图形化可视界面，默认端口 **7474**（可在启动前改配置调整）。界面顶部是查询入口，下方展示返回结果：如果返回的是节点及节点间关系，会直接画成图，提供图形、文本、表格、代码四种展示方式。在可视界面里既能执行 Cypher 命令，也能直观看到建好的知识图谱长什么样。

## Cypher 入门：创建、约束、索引、查询

Cypher 是声明式语言，看到写法就基本知道含义，好学但能表达复杂查询。按「创建节点 → 创建关系 → 约束与索引 → 查询」四步过一遍课程用例。

### 创建节点与关系

节点由**变量 + 标签 + 属性**构成，属性写在大括号里、可以有多个：

```cypher
CREATE (p:Person {name: '爱丽丝'})
CREATE (m:Movie {title: '黑客帝国'})
```

`p` 是变量（代表这个节点），`Person` 是标签（节点的类型），大括号里是属性。建关系用**箭头表示方向**，关系同样可以带属性（示例给了 roles 与 rating 两个属性）：

```cypher
MATCH (p:Person {name: '爱丽丝'}), (m:Movie {title: '黑客帝国'})
CREATE (p)-[:喜欢 {roles: ['观众'], rating: 9.2}]->(m)
```

方向性写法 `(p)-[:喜欢]->(m)` 表达的是「爱丽丝喜欢黑客帝国」，箭头反过来含义就反了。有了这两招，三元组落库就是水到渠成：主体和客体建成节点，谓语建成关系。

### 约束与索引

**约束**是给某类实体加检查机制，比如要求 Movie 节点的 title 唯一，再创建同名电影就会报错，以此保证数据质量、杜绝重复：

```cypher
CREATE CONSTRAINT FOR (n:Movie) REQUIRE (n.title) IS UNIQUE
```

**索引**建立在节点的常用属性上：我们经常按属性查节点和关系，不建索引的话 MATCH 会退化成全图扫描，数据量一大就明显变慢，建了索引这类查询速度会大幅提升：

```cypher
CREATE INDEX FOR (n:Movie) ON (n.release)
```

### MATCH 查询：从单节点到多跳

查询的两个关键词：**MATCH** 匹配图中满足条件的数据，**RETURN** 把结果返回。最简单的是按属性找节点：

```cypher
MATCH (tom:Person {name: 'Tom Hanks'}) RETURN tom
```

MATCH 支持 WHERE 条件查询，比如查 1990 到 2000 年之间发布的电影：

```cypher
MATCH (m:Movie) WHERE m.release >= 1990 AND m.release <= 2000
RETURN m.title
```

真正体现图数据库威力的是**关系查询**。三段式读法：先匹配 Tom Hanks 这个节点，再看他与哪些节点有 `ACTED_IN` 关系（都是电影），最后返回他参演的所有电影：

```cypher
MATCH (p:Person {name:'Tom Hanks'})-[:ACTED_IN]->(m:Movie)
RETURN p, m
```

关系模式可以**双向接力**：Tom Hanks 参演的电影，别人也参演过，箭头从右往左指，匹配出的 `c` 就是与汤姆·汉克斯共同参演过电影的人：

```cypher
MATCH (p:Person {name:'Tom Hanks'})-[:ACTED_IN]->(m:Movie)<-[:ACTED_IN]-(c:Person)
RETURN c.name
```

关系类型也可以**先不确定**：查与电影《云图》有关系的所有人，连同关系类型（导演还是演员？）和角色属性一起返回：

```cypher
MATCH (p:Person)-[r]->(m:Movie {title:'Cloud Atlas'})
RETURN p.name, type(r), r.roles
```

最后是**多跳连接查询**：A 认识 B、B 认识 C，能不能一次查出与 A 相隔一跳、两跳的所有数据？用星号加跳数范围 `[*1..2]`，1 是直接连接，2 是隔一个连接，以此类推：

```cypher
MATCH (bacon:Person {name:'Kevin Bacon'})-[*1..2]-(hollywood)
RETURN DISTINCT hollywood, bacon
```

注意两个细节：箭头省略表示**不区分方向**（双向都可经过）；DISTINCT 做**去重**：同一节点可能被多条路径重复命中。

## 实测：图引擎复现全部查询语义

Neo4j 是 Java 服务端，需要 JDK + Neo4j 分发版运行；本机 Docker 无法拉取 neo4j 镜像（网络不可用），**Cypher 语句按官方语法书写、未在真实服务端执行**。下面用纯 stdlib 实现一个迷你图引擎，把上述每条语句的**查询语义**逐一复现（已声明）：建节点带唯一性约束、建属性索引、按属性匹配、WHERE 范围过滤、带方向的关系模式、多跳 `[*1..2]` 与 DISTINCT。数据采用课程同款经典电影图谱子集（真实电影事实：汤姆·汉克斯、凯文·贝肯与各自参演电影）：

```python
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
                dup = [n for n in self.nodes if n[1] == label
                       and n[2].get(prop) == props[prop]]
                if dup:
                    raise ConstraintError(
                        "ConstraintValidationFailed: {} {} already exists".format(label, props))
        self._nid += 1
        node = (self._nid, label, props)
        self.nodes.append(node)
        if ("Movie", "title") in self.indexes and label == "Movie" and "title" in props:
            self.indexes[("Movie", "title")].setdefault(props["title"], []).append(self._nid)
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
```

本机 Python 3.7.4 实测输出：

```text
== Cypher: CREATE CONSTRAINT FOR (n:Movie) REQUIRE (n.title) IS UNIQUE
== Cypher: CREATE (p:Person {name: 'Alice'})  /  CREATE (m:Movie {title: 'The Matrix'})
   nodes created: 2
== Cypher: CREATE (p)-[:LIKED {roles: ['audience'], rating: 9.2}]->(m)  (direction Alice -> Matrix)
   edge created: (Alice)-[:LIKED]->(The Matrix)
== Cypher: CREATE INDEX FOR (n:Movie) ON (n.release)
   index built over 1 movie nodes
== constraint fires on duplicate title
   ERROR: ConstraintValidationFailed: Movie {'title': 'The Matrix', 'release': 1999} already exists

== load movie-graph subset (real facts, movie & release year)
   11 Person/Movie nodes + 11 ACTED_IN edges loaded

== Cypher: MATCH (tom:Person {name: 'Tom Hanks'}) RETURN tom
   -> Person{'name': 'Tom Hanks'}
== Cypher: MATCH (m:Movie) WHERE m.release >= 1990 AND m.release <= 2000 RETURN m.title
   -> ['Apollo 13', 'Forrest Gump', 'Saving Private Ryan', 'The Green Mile', 'The Matrix']
== Cypher: MATCH (p:Person {name:'Tom Hanks'})-[:ACTED_IN]->(m) RETURN m.title
   -> Forrest Gump (roles=['Forrest'])
   -> Saving Private Ryan (roles=['Captain Miller'])
   -> Apollo 13 (roles=['Jim Lovell'])
   -> The Green Mile (roles=['Paul Edgecomb'])
   -> Cloud Atlas (roles=['Zachry'])
== Cypher: (p {name:'Tom Hanks'})-[:ACTED_IN]->(m)<-[:ACTED_IN]-(c) RETURN c.name
   -> ['Gary Sinise', 'Kevin Bacon', 'Matt Damon', 'Robin Wright']
== Cypher: MATCH (p:Person)-[r]->(m:Movie {title:'Cloud Atlas'}) RETURN p.name, type(r), r.roles
   -> Tom Hanks | ACTED_IN | ['Zachry']
   -> Robin Wright | ACTED_IN | ['Meronym']
== Cypher: MATCH (bacon {name:'Kevin Bacon'})-[*1..2]-(hollywood) RETURN DISTINCT hollywood
   1-hop (1 nodes): ["Movie{'title': 'Apollo 13', 'release': 1995}"]
   2-hop (2 nodes): ["Person{'name': 'Tom Hanks'}", "Person{'name': 'Gary Sinise'}"]
   DISTINCT total: 4 nodes (1 start + 3 reached)
```

逐段读这份输出。**约束真的拦得住脏数据**：唯一性约束建立后再造一本同名《黑客帝国》直接报 `ConstraintValidationFailed`，这就是「保证数据质量、不出现重复」的具体体现。**关系查询的三段式语义得到验证**：汤姆·汉克斯一跳命中 5 部参演电影（带角色属性），双向接力模式找出 4 位共同参演者（含凯文·贝肯，他们都在《阿波罗13号》里），未定类型的 `type(r)` 查询则把人与《云图》之间的每条关系连人带类型带角色一起列出。**多跳查询画出以凯文·贝肯为中心的星形**：1 跳是他参演的《阿波罗13号》，2 跳沿该片延伸出汤姆·汉克斯和加里·西尼斯两位演员，DISTINCT 去重后共 4 个节点，与课程可视界面里那个「中间是 Kevin、一跳两跳展开」的截图语义一致。

对照实测，再画一张凯文·贝肯多跳查询的图，直观感受 `[*1..2]` 的行走方式：

```mermaid
graph LR
    KB["Kevin Bacon"] -->|"ACTED_IN 1跳"| A13["Apollo 13"]
    A13 -->|"ACTED_IN 2跳 反向"| TH["Tom Hanks"]
    A13 -->|"ACTED_IN 2跳 反向"| GS["Gary Sinise"]
```

1 跳沿边到达电影节点，2 跳继续沿边到达共同参演的人；`[*1..2]` 把这两层的所有可达节点一次返回，DISTINCT 保证不重不漏。

## 小结

- 图数据库选型：Neo4j 轻量擅长复杂关系与中小规模（类比向量库里的 Chroma），NebulaGraph 原生分布式、千亿节点万亿边毫秒延迟（类比 Milvus）；数据模型与事务支持相同，差别在分布式路径（集群模式 vs 原生）与查询语言（声明式 Cypher vs 过程式 GQL）；千万级以下选 Neo4j，亿级高并发选 NebulaGraph。
- Neo4j 依赖 JDK 17，社区版解压即用，`neo4j start/stop` 管理服务，7474 端口的可视界面支持图形/文本/表格/代码四种展示。
- Cypher 四组语法：CREATE 建节点（变量+标签+属性）与建关系（箭头定方向、关系可带属性）；CREATE CONSTRAINT 唯一性约束保数据质量；CREATE INDEX 属性索引提查询速度；MATCH/RETURN + WHERE 做过滤查询，关系模式支持单向、双向接力与未定类型，`[*1..2]` 做多跳连接、DISTINCT 去重。
- 实测复现：stdlib 图引擎逐条复现查询语义：约束拦截重复节点、汤姆·汉克斯 5 部电影、4 位共同参演者、凯文·贝肯多跳 4 节点去重结果；Neo4j 服务端（JDK + 5.23 社区版）未在本机执行，Cypher 语句按官方语法书写。

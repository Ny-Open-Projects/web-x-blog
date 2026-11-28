---
disableNunjucks: true
title: "第10章路线图：知识图谱登场，从 RAG 到 Graph RAG"
date: 2026-11-22 11:16:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 第10章路线图：知识图谱登场，从 RAG 到 Graph RAG

制度问答助手做到 V2.0，检索增强的十八般武艺已经用了一圈；V3.0 要换的不是检索技巧，而是**知识的组织方式**：引入知识图谱（Knowledge Graph），把 RAG 升级成 Graph RAG。这一节是第 10 章的路线图：先弄清知识图谱是什么、凭什么值得引入 RAG，再预告本章六步学习路径。看完你会知道接下来几节在解决什么问题、最终能亲手做出什么。

## 知识图谱是什么

知识图谱是一种**图结构的数据库**，用来存储和表示三类东西：

- **实体**：现实世界中的对象，比如人、地点、事物，或者某种概念；
- **属性**：实体身上的描述信息，比如名称、类型、描述等等；
- **关系**：实体与实体之间的连接。这是知识图谱区别于普通数据库的关键：不只存「有哪些东西」，还存「这些东西之间是什么关系」。

知识图谱的目的，是把现实世界的信息**以结构化的方式组织起来，让机器可以更高效地理解和处理**。用课程里的经典示例画出来就是一张有向图：

```mermaid
graph LR
    ML["MONA LISA 蒙娜丽莎"] -->|"is painted by"| DV["DA VINCI 达芬奇"]
    ML -->|"is located in"| LO["LOUVRE 卢浮宫"]
    LO -->|"is located in"| PA["PARIS 巴黎"]
    DV -->|"has lived in"| PA
```

四个实体节点（蒙娜丽莎、达芬奇、卢浮宫、巴黎），三条关系边（is painted by / is located in / has lived in），再加上每个节点自带的类型、描述等属性，一幅画的作者、收藏地、作者的生活轨迹，全被表达成了机器可以直接遍历的结构。

## 为什么值得引入 RAG

向量检索的强项是「语义相近的文本块」，但它处理**关系型问题**天然吃力。比如问「蒙娜丽莎的作者在哪里生活过？」，答案不在任何一段文字里，而要连走两步：先查「蒙娜丽莎的作者是达芬奇」，再查「达芬奇生活在哪里」。这类**多跳查询**在向量空间里没有对应的「语义相近文本」，召回常常失败。

而知识图谱存储的恰恰是丰富的语义关系数据：关系被显式建模成边，查询就是沿边行走，一步一个确定的关系。把这种结构化数据引入 RAG 流程，让关系型问题走图谱、语义型问题走向量，就是本章要做的 Graph RAG：用两种知识组织方式的互补来提升 RAG 系统的性能。

这件事用最朴素的代码就能体会。下面用纯 Python（stdlib，本机 3.7.4 实测）把上面的示例图表示成三元组列表加属性字典，再回答三个问题：一跳的查关系，两跳的走边接力，全程没有任何文本排序参与：

```python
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
```

实测输出：

```text
triples:
  (蒙娜丽莎 , is painted by , 达芬奇)
  (蒙娜丽莎 , is located in , 卢浮宫)
  (卢浮宫 , is located in , 巴黎)
  (达芬奇 , has lived in , 巴黎)

Q1 蒙娜丽莎的作者是谁？
  A1: 1-hop -> 达芬奇
Q2 蒙娜丽莎的作者在哪里生活过？
  A2: 2-hop -> 达芬奇 -> 巴黎
Q3 蒙娜丽莎收藏在哪个城市？
  A3: 2-hop -> 卢浮宫 -> 巴黎

attribute of 达芬奇: {'类型': '人物', '描述': '文艺复兴画家'}
each answer took 1-2 exact-relation walks, no text ranking involved
```

三个答案全部来自**沿关系边的确定性行走**：一跳直接命中（作者是达芬奇），两跳接力到达（作者在巴黎生活过、画作收藏在巴黎）。同一类问题交给向量检索，得先祈祷某段文本恰好同时写到了「蒙娜丽莎」和「巴黎」。这正是图谱的价值：**关系被显式存储，多跳问题被分解成确定性的边遍历**。

## 本章路线图：六步走进 Graph RAG

本章沿「数据 → 存储 → 区别 → 实战 → 总结」展开，六个学习目标对应六站：

```mermaid
flowchart TD
    A["10-2 认识金融智库数据 特别的知识三元组"] --> B["10-3 存储与操作 neo4j 与 NebulaGraph"]
    B --> C["动手构建金融智库知识图谱"]
    C --> D["RAG 与 Graph RAG 的区别"]
    D --> E["案例实战 构建金融智库 Graph RAG"]
    E --> F["总结展望 自我学习与跟进前沿"]
```

- **认识数据**：金融智库知识图谱的数据长什么样，也就是特别的知识三元组（下一节的主角）；
- **存储与操作**：两种主流图数据库 Neo4j 与 NebulaGraph，以及它们特有的查询方法；
- **动手构建**：亲手把金融智库数据建成本地知识图谱；
- **厘清区别**：普通 RAG 与 Graph RAG（知识图谱 RAG）到底差在哪，从而看清 Graph RAG 的特点与适用场景；
- **完整案例**：构建一个金融智库的 Graph RAG 应用；
- **总结展望**：知识图谱 RAG 是当前热门且快速演进的技术，几乎每个月都有新东西，如何自我学习、跟进前沿，是本章最后的分享。

最后一站的干货可以提前放在这里。入门新领域：先从综述文章里抓高频关键词，借 AI 助手和搜索引擎弄清每个词的含义，再读几本经典书或论文搭起系统框架，跟着领域专家的观点复述加深理解。跟进前沿：订阅技术媒体与论文渠道，由粗到细地读论文并结合代码佐证，定期翻综述补遗漏，最后写成博客或笔记输出，用费曼式的输出倒逼知识内化。

路线的起点是数据本身：图谱再智能，也要先看清它存储的三元组长什么样。下一节就去认识金融智库的知识图谱数据。

## 小结

- 知识图谱 = 图结构数据库：实体（人/地点/事物/概念）+ 属性（名称/类型/描述）+ 实体间关系；目的是把现实世界信息结构化，让机器高效理解和处理。
- 引入 RAG 的理由：向量检索擅长语义相近的文本块，多跳关系问题（「作者的作者」「A 的所在地在哪座城市」）没有对应的相近文本；图谱把关系显式建模为边，多跳查询变成确定性的边遍历。
- 三元组 `(头实体, 关系, 尾实体)` 加属性字典即可表达一张小图；本机实测一跳、两跳查询全部确定性命中，无需文本排序。
- 本章六站：金融智库三元组数据 → Neo4j/NebulaGraph 存储操作 → 动手建图 → RAG vs Graph RAG → Graph RAG 实战 → 总结展望（自我学习跟进前沿）。

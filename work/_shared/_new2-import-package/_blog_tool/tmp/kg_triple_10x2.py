# -*- coding: utf-8 -*-
"""Knowledge triples (lesson 10-2) reproduced with stdlib (Python 3.7).

A tiny in-memory KG: wildcard triple lookup, relation directionality
(directed 住在 vs symmetric 认识), inference (transitive/symmetric
closure), converting an OpenKG IREE risk-event JSON into triples, and a
literal-valued attribute query (Einstein's birth year) - the QA pattern.
"""
import json

TRIPLES = [
    (u"詹姆斯", u"喜欢", u"蒙娜丽莎画像"),
    (u"达芬奇", u"创作了", u"蒙娜丽莎画像"),
    (u"蒙娜丽莎画像", u"收藏于", u"卢浮宫"),
    (u"卢浮宫", u"位于", u"巴黎"),
    (u"巴黎", u"位于", u"法国"),
    (u"卢浮宫", u"是", u"博物馆"),
    (u"张三", u"认识", u"李四"),
    (u"张三", u"住在", u"北京"),
    (u"爱因斯坦", u"出生年份", u"1879"),
    (u"雪佛龙", u"风险事件_裁员", u"北京时间28日"),
    (u"某投资机构", u"投资", u"公司#5617"),
]
EDGE_ATTRS = {
    (u"某投资机构", u"投资", u"公司#5617"):
        {u"轮次": u"新三板定增", u"时间": u"2016-03-04"},
    (u"雪佛龙", u"风险事件_裁员", u"北京时间28日"):
        {u"来源": u"OpenKG IREE 数据集"},
}
SYMMETRIC = set([u"认识"])     # symmetric relations
TRANSITIVE = set([u"位于"])    # transitive relations

IREE_SAMPLE = {
    "title": u"雪佛龙计划大规模裁员 约6000个工作岗位面临风险",
    "content": u"北京时间28日消息，雪佛龙计划今年将全球员工人数削减10%至15%...",
    "label": [
        {"event_type": u"裁员",
         "arguments": [{u"主体": u"雪佛龙", u"时间": u"北京时间28日"}]},
    ],
}


def lookup(head=None, relation=None, tail=None):
    out = []
    for (h, r, t) in TRIPLES:
        if head is not None and h != head:
            continue
        if relation is not None and r != relation:
            continue
        if tail is not None and t != tail:
            continue
        out.append((h, r, t))
    return out


def infer():
    """Derive new facts: symmetric closure + transitive closure."""
    derived = []
    for (h, r, t) in TRIPLES:
        if r in SYMMETRIC and not lookup(t, r, h):
            derived.append((t, r, h, u"对称性"))
    for (h, r, t) in TRIPLES:
        if r in TRANSITIVE:
            for (_, _, t2) in lookup(t, r):
                if not lookup(h, r, t2):
                    derived.append((h, r, t2, u"传递性"))
    return derived


if __name__ == u"__main__":
    print("== 1. predicates connect entities (all triples about the painting)")
    for h, r, t in lookup(tail=u"蒙娜丽莎画像") + lookup(head=u"蒙娜丽莎画像"):
        print("   ({} , {} , {})".format(h, r, t))

    print("== 2. directionality: directed relation 住在")
    print("   lookup(张三, 住在) -> {}".format(lookup(u"张三", u"住在")))
    print("   lookup(北京, 住在) -> {}  (reversed direction: empty)".format(
        lookup(u"北京", u"住在")))

    print("== 3. inference derives new facts from known ones")
    for h, r, t, why in infer():
        print("   derived by {}: ({} , {} , {})".format(why, h, r, t))

    print("== 4. QA on a literal attribute (客体=字面量值)")
    hit = lookup(u"爱因斯坦", u"出生年份")
    print("   爱因斯坦是在哪一年出生的？ -> {}".format(hit[0][2]))

    print("== 5. OpenKG IREE risk-event JSON -> triples")
    text = json.dumps(IREE_SAMPLE, ensure_ascii=False)
    event = json.loads(text)["label"][0]
    print("   news title: {}".format(IREE_SAMPLE["title"]))
    for arg in event["arguments"]:
        triple = (arg[u"主体"], u"风险事件_" + event["event_type"], arg[u"时间"])
        print("   extracted triple: ({} , {} , {})".format(*triple))
        print("   edge attrs: {}".format(EDGE_ATTRS.get(triple, {})))

    print("== 6. investment edge with attributes")
    triple = (u"某投资机构", u"投资", u"公司#5617")
    print("   ({} , {} , {}) attrs={}".format(
        triple[0], triple[1], triple[2], EDGE_ATTRS[triple]))

    print("== 7. financial query: risk events of Chevron")
    for h, r, t in lookup(u"雪佛龙"):
        print("   ({} , {} , {})".format(h, r, t))

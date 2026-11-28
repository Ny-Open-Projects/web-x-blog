# -*- coding: utf-8 -*-
"""Financial KG build + Cypher MATCH (lesson 10-5) with stdlib (Python 3.7).

Reproduces the py2neo ingest logic (Node / graph.merge with merge-key /
Relationship / graph.create) and then runs the five MATCH queries the
lesson demos. The mini graph engine mimics py2neo semantics: merge reuses
an existing node with the same (label, merge-key) instead of creating a
duplicate; create always appends. Data: real lesson values kept
(Chevron/laid-off, pledge 11,000,000 shares, 3 name mappings, BYD event
types, iFlytek events, investor names), extra rows DECLARED synthetic to
make the five queries answerable.
"""

class Py2NeoGraph(object):
    def __init__(self):
        self.nodes = []   # (label, props)
        self.edges = []   # (src_label+name, rel_type, dst_label+name, props)
        self._ids = {}

    def merge(self, node, label, key):
        """graph.merge(node, label, key): reuse same (label, key) node."""
        ident = (label, node[1][key])
        if ident in self._ids:
            return self._ids[ident]
        self.nodes.append(node)
        self._ids[ident] = node
        return node

    def create(self, relationship):
        """graph.create(rel): always append."""
        src, rel_type, dst, props = relationship
        self.edges.append((src, rel_type, dst, props))

    def node(self, label, **props):
        return (label, props)

    def rel(self, src, rel_type, dst, **props):
        return (src, rel_type, dst, props)

    def count(self, label):
        return len([n for n in self.nodes if n[0] == label])


# ---------- source data (shapes follow the lesson; see docstring) ----------

EVENT_DATA = [
    {u"title": u"雪佛龙计划大规模裁员 约6000个工作岗位面临风险",
     u"content": u"北京时间28日消息，雪佛龙计划今年将全球员工人数削减10%至15%...",
     u"label": [{u"event_type": u"裁员",
                 u"arguments": [{u"主体": u"雪佛龙", u"时间": u"北京时间28日"}]}]},
    {u"title": u"格力电器股权质押公告", u"content": u"格力电器公告显示...",
     u"label": [{u"event_type": u"股权质押",
                 u"arguments": [{u"主体": u"格力电器", u"时间": u"2020年5月25日",
                                 u"数值": u"1100万股"}]}]},
    {u"title": u"瑞幸咖啡业绩承诺公告", u"content": u"瑞幸咖啡公告...",
     u"label": [{u"event_type": u"业绩承诺未达标",
                 u"arguments": [{u"主体": u"瑞幸咖啡", u"时间": u"2020年4月"}]}]},
    {u"title": None, u"content": u"某媒体报道...",
     u"label": [{u"event_type": u"业绩承诺未达标",
                 u"arguments": [{u"主体": u"格力电器", u"时间": u"2019年12月"}]}]},
    {u"title": u"比亚迪债务情况报道", u"content": u"...",
     u"label": [{u"event_type": u"债务增加",
                 u"arguments": [{u"主体": u"比亚迪", u"时间": u"2020年6月"}]}]},
    {u"title": u"比亚迪产品发布会", u"content": u"...",
     u"label": [{u"event_type": u"产品创新",
                 u"arguments": [{u"主体": u"比亚迪", u"时间": u"2020年7月"}]}]},
    {u"title": None, u"content": u"...",
     u"label": [{u"event_type": u"利润下滑",
                 u"arguments": [{u"主体": u"比亚迪", u"时间": u"2020年8月"}]}]},
    {u"title": u"比亚迪与丰田合作", u"content": u"...",
     u"label": [{u"event_type": u"业务合作",
                 u"arguments": [{u"主体": u"比亚迪", u"时间": u"2020年3月"}]}]},
    {u"title": None, u"content": u"...",
     u"label": [{u"event_type": u"转型",
                 u"arguments": [{u"主体": u"比亚迪", u"时间": u"2020年9月"}]}]},
    {u"title": u"科大讯飞组织调整", u"content": u"...",
     u"label": [{u"event_type": u"裁员",
                 u"arguments": [{u"主体": u"科大讯飞", u"时间": u"2019年"}]}]},
    {u"title": u"科大讯飞发布新品", u"content": u"...",
     u"label": [{u"event_type": u"产品创新",
                 u"arguments": [{u"主体": u"科大讯飞", u"时间": u"2020年10月"}]}]},
    {u"title": None, u"content": u"...",
     u"label": [{u"event_type": u"股份解禁",
                 u"arguments": [{u"主体": u"科大讯飞", u"时间": u"2021年1月"}]}]},
]

# mapping built in lesson 10-4: event short name -> invest full name(s)
EVEN_TYPE_COMPANY_DICT = {
    u"格力电器": [u"珠海格力电器股份有限公司"],
    u"瑞幸咖啡": [u"瑞幸咖啡北京有限公司"],
    u"小米": [u"小米科技有限公司"],
    u"比亚迪": [u"比亚迪股份有限公司"],
    u"科大讯飞": [u"科大讯飞股份有限公司"],
}

INVEST_JSON = {u"@graph": [
    {u"@id": u"inv_1", u"@type": u"investor", u"name": u"中瑞深圳",
     u"relationship": {u"investCompany": [
         {u"company": u"co_5617", u"round": u"新三板定增", u"time": u"2016-03-04"}]}},
    {u"@id": u"inv_2", u"@type": u"investor", u"name": u"宇信资本",
     u"relationship": {u"investCompany": [
         {u"company": u"co_5617", u"round": u"A轮", u"time": u"2017-05-01"},
         {u"company": u"co_2001", u"round": u"A轮", u"time": u"2019-03-01"},
         {u"company": u"co_2002", u"round": u"B轮", u"time": u"2018-01-01"}]}},
    {u"@id": u"inv_3", u"@type": u"investor", u"name": u"广州基金",
     u"relationship": {u"investCompany": [
         {u"company": u"co_5617", u"round": u"战略投资", u"time": u"2018-09-01"},
         {u"company": u"co_2001", u"round": u"A轮", u"time": u"2019-03-01"},
         {u"company": u"co_1002", u"round": u"新三板定增", u"time": u"2016-03-04"}]}},
    {u"@id": u"co_5617", u"@type": u"company", u"name": u"科大讯飞股份有限公司",
     u"alterNames": [], u"establishDate": u"1999-12-30", u"address": u"合肥",
     u"relationship": {u"applyPatent": [{u"@id": u"pat_1"}]}},
    {u"@id": u"co_2001", u"@type": u"company", u"name": u"杭州格象科技有限公司",
     u"alterNames": [], u"establishDate": u"2018-06-01", u"address": u"杭州",
     u"relationship": {u"applyPatent": []}},
    {u"@id": u"co_2002", u"@type": u"company", u"name": u"深圳优地科技有限公司",
     u"alterNames": [], u"establishDate": u"2016-09-01", u"address": u"深圳",
     u"relationship": {u"applyPatent": [{u"@id": u"pat_2"}]}},
    {u"@id": u"co_2003", u"@type": u"company", u"name": u"广州博鳌纵横网络科技有限公司",
     u"alterNames": [], u"establishDate": u"2015-03-01", u"address": u"广州",
     u"relationship": {u"applyPatent": []}},
    {u"@id": u"co_1001", u"@type": u"company", u"name": u"小米科技有限公司",
     u"alterNames": [u"小米"], u"establishDate": u"2010-04-01", u"address": u"北京",
     u"relationship": {u"applyPatent": []}},
    {u"@id": u"co_1002", u"@type": u"company", u"name": u"珠海格力电器股份有限公司",
     u"alterNames": [], u"establishDate": u"1991-06-28", u"address": u"珠海",
     u"relationship": {u"applyPatent": []}},
    {u"@id": u"co_1003", u"@type": u"company", u"name": u"瑞幸咖啡北京有限公司",
     u"alterNames": [], u"establishDate": u"2017-10-01", u"address": u"北京",
     u"relationship": {u"applyPatent": []}},
    {u"@id": u"co_1004", u"@type": u"company", u"name": u"比亚迪股份有限公司",
     u"alterNames": [], u"establishDate": u"1995-02-24", u"address": u"深圳",
     u"relationship": {u"applyPatent": []}},
    {u"@id": u"pat_1", u"@type": u"patent", u"name": u"一种语音识别方法",
     u"ptype": u"发明专利"},
    {u"@id": u"pat_2", u"@type": u"patent", u"name": u"一种自动驾驶控制方法",
     u"ptype": u"发明专利"},
]}
OBJ_BY_ID = dict((e[u"@id"], e) for e in INVEST_JSON[u"@graph"])

graph = Py2NeoGraph()


def name_of(node):
    return node[1][u"name"]


def build_events():
    """Lesson block 1: EventType/Company nodes + HAPPEN relationships."""
    for data in EVENT_DATA:
        title, content = data[u"title"], data[u"content"]
        for label in data[u"label"]:
            event_type = label[u"event_type"]
            et_node = graph.node(u"EventType", name=event_type)
            et_node = graph.merge(et_node, u"EventType", u"name")
            if u"arguments" not in label:
                continue
            cname = u""
            tmp_args = {}
            for arg in label[u"arguments"]:
                for key, value in arg.items():
                    if key == u"主体":
                        cname = value
                    else:
                        tmp_args[key] = value
            if cname in EVEN_TYPE_COMPANY_DICT:
                for full in EVEN_TYPE_COMPANY_DICT[cname]:
                    c_node = graph.node(u"Company", name=full)
                    c_node = graph.merge(c_node, u"Company", u"name")
                    rel = graph.rel(c_node, u"HAPPEN", et_node)
                    for key, value in tmp_args.items():
                        rel[3][key] = value
                    rel[3][u"title"] = title
                    rel[3][u"content"] = content
                    graph.create(rel)


def build_invest():
    """Lesson block 2+3: Company/Patent/Investor + HAVE / INVEST."""
    for ele in INVEST_JSON[u"@graph"]:
        if ele[u"@type"] == u"company":
            c_node = graph.node(u"Company", name=ele[u"name"],
                                establishDate=ele[u"establishDate"],
                                address=ele[u"address"])
            c_node = graph.merge(c_node, u"Company", u"name")
            patents = ele[u"relationship"][u"applyPatent"]
            if len(patents):
                for pat in patents:
                    pname = OBJ_BY_ID[pat[u"@id"]][u"name"]
                    p_node = graph.node(u"Patent", name=pname)
                    p_node = graph.merge(p_node, u"Patent", u"name")
                    graph.create(graph.rel(c_node, u"HAVE", p_node))
        elif ele[u"@type"] == u"investor":
            i_node = graph.node(u"Investor", name=ele[u"name"])
            i_node = graph.merge(i_node, u"Investor", u"name")
            for inv in ele[u"relationship"][u"investCompany"]:
                comp = OBJ_BY_ID[inv[u"company"]]
                c_node = graph.node(u"Company", name=comp[u"name"],
                                    establishDate=comp[u"establishDate"],
                                    address=comp[u"address"])
                c_node = graph.merge(c_node, u"Company", u"name")
                graph.create(graph.rel(i_node, u"INVEST", c_node,
                                       round=inv[u"round"], time=inv[u"time"]))


# ---------- five MATCH queries (semantics of the lesson's Cypher) ----------

def q1():
    print("== Q1: MATCH (company)-[r:HAPPEN]->(e:EventType {name: '业绩承诺未达标'})")
    print("        RETURN company.name as name, r.title as title")
    for src, rt, dst, props in graph.edges:
        if rt == u"HAPPEN" and dst[1][u"name"] == u"业绩承诺未达标":
            print("   -> name={} title={}".format(name_of(src), props.get(u"title")))


def q2():
    print("== Q2: MATCH (c:Company)-[r:HAPPEN]->(e) WHERE c.name CONTAINS '比亚迪'")
    print("        RETURN c.name as name, r.title as title, e.name as event")
    for src, rt, dst, props in graph.edges:
        if rt == u"HAPPEN" and u"比亚迪" in src[1][u"name"]:
            print("   -> name={} | event={} | title={}".format(
                src[1][u"name"], dst[1][u"name"], props.get(u"title")))


def invested_companies(investor_name):
    return [dst for src, rt, dst, _ in graph.edges
            if rt == u"INVEST" and src[1][u"name"] == investor_name]


def investors_of(company_name):
    return [src for src, rt, dst, _ in graph.edges
            if rt == u"INVEST" and dst[1][u"name"] == company_name]


def q3():
    print("== Q3: MATCH (iv:Investor)-[:INVEST]->(c:Company {name: '科大讯飞股份有限公司'})")
    print("        RETURN iv.name")
    print("   -> {}".format([name_of(i) for i in investors_of(u"科大讯飞股份有限公司")]))


def q4():
    print("== Q4: MATCH (iv:Investor {name: '中瑞深圳'})-[:INVEST]->(c)-[:HAPPEN]->(e)")
    print("        RETURN iv.name, c.name, e.name")
    for c in invested_companies(u"中瑞深圳"):
        for src, rt, dst, _ in graph.edges:
            if rt == u"HAPPEN" and src == c:
                print("   -> 中瑞深圳 | {} | {}".format(name_of(c), name_of(dst)))


def q5():
    print("== Q5: MATCH (iv:Investor)-[:INVEST]->(c:Company {name: '杭州格象科技有限公司'})")
    print("        RETURN iv.name, c.name")
    target = u"杭州格象科技有限公司"
    holders = investors_of(target)
    print("   investors of target -> {}".format([name_of(i) for i in holders]))
    pairs = []
    for iv in holders:
        for c in invested_companies(name_of(iv)):
            if name_of(c) != target:
                pairs.append("{} -> {}".format(name_of(iv), name_of(c)))
    print("   their other investments -> {} ({} pairs)".format(pairs, len(pairs)))


if __name__ == u"__main__":
    build_events()
    build_invest()
    print("== ingest done")
    comp = [n for n in graph.nodes if n[0] == u"Company"]
    names = [name_of(n) for n in comp]
    print("   Company nodes: {} (distinct names: {})".format(len(names), len(set(names))))
    print("   EventType nodes: {} | Patent nodes: {} | Investor nodes: {}".format(
        graph.count(u"EventType"), graph.count(u"Patent"), graph.count(u"Investor")))
    print("   edges: HAPPEN={} HAVE={} INVEST={}".format(
        len([1 for e in graph.edges if e[1] == u"HAPPEN"]),
        len([1 for e in graph.edges if e[1] == u"HAVE"]),
        len([1 for e in graph.edges if e[1] == u"INVEST"])))
    skipped = [d[u"label"][0][u"arguments"][0][u"主体"] for d in EVENT_DATA
               if d[u"label"][0][u"arguments"][0][u"主体"] not in EVEN_TYPE_COMPANY_DICT]
    print("   unmapped subjects skipped by merge-guard: {}".format(sorted(set(skipped))))
    print()
    q1()
    print()
    q2()
    print()
    q3()
    print()
    q4()
    print()
    q5()

# 实战建图（下）：三元组入库与 MATCH 查询

上一节把金融数据加工成了节点和关系的"原料"：四个实体、三组关系、一份简称到全称的映射表。这一节完成下半场——用 py2neo 把这些三元组真正写入 Neo4j（节点用 merge 入库、关系用 create 入库），然后回到 10-3 学的 Cypher，用 `graph.run` 跑五段 MATCH 查询：业绩承诺未达标的公司有哪些、比亚迪相关的公司发生了什么事件、谁投资了科大讯飞、中瑞深圳投的公司出过什么事、一家杭州科技公司的投资方又投了谁。跑完这一节，一张可查询的金融知识图谱就立起来了。

## merge 入库：没有就创建，有就合并

节点入库用 **`graph.merge(节点, 标签, 合并键)`**。合并键是节点某个属性名（课程用名称），merge 函数拿它判断是不是同一个节点：图里没有就 CREATE 一个新的，有就合并、不重复创建。为什么节点必须这么小心？因为同一实体总会在多条数据里反复出现——"科大讯飞股份有限公司"既会从事件数据里来，也会从投资数据里来，重复建节点会让图谱失真。关系入库则用 **`graph.create(关系)`** 直接创建，不做判重——同一家公司发生两次同类事件是两个独立事实，关系本来就该多条并存。这两个函数的选择逻辑，正是"节点唯一、关系可重复"这一图建模常识在代码层的落地。

## 公司-事件类型：HAPPEN 关系

先建事件侧。遍历事件数据：提取报道的 title 与 content；遍历 label 拿到事件类型，用 Node 建一个标签为 `EventType` 的节点，merge 入库；再遍历 arguments，把"主体"单独拎出来作公司名，其余属性（时间、数值等）存进临时字典。公司名是简称，要经过上节建立的映射表转成全称才建节点（来源：课程 Notebook 演示）：

```python
for data in tqdm(event_type_data):
    title = data['title']
    content = data['content']
    for label in data['label']:
        event_type = label['event_type']
        event_type_node = Node("EventType", name=event_type)
        graph.merge(event_type_node, "EventType", "name")   # 按名称合并去重
        if 'arguments' in label:
            cname = ''
            tmp_args = {}
            for arg in label['arguments']:
                for key, value in arg.items():
                    if key == "主体":                       # 主体 -> 公司名称
                        cname = value
                    else:                                   # 其他属性留给关系
                        tmp_args[key] = value
            if cname in even_type_company_dict:             # 有映射才建
                for company_name in even_type_company_dict[cname]:
                    company_node = Node("Company", name=company_name)
                    graph.merge(company_node, "Company", "name")
                    relationship = Relationship(company_node, "HAPPEN", event_type_node)
                    for key, value in tmp_args.items():     # 时间/数值等放关系属性
                        relationship[key] = value
                    relationship['title'] = title           # 报道溯源放关系属性
                    relationship['content'] = content
                    graph.create(relationship)              # 关系直接创建
```

注意两个细节：**映射表是闸门**——`雪佛龙` 这类没有映射到投资数据全称的主体直接被跳过，图谱里只保留能对齐的公司；**关系属性很厚**——时间、数值来自 arguments，title、content 来自报道本身，让每条 HAPPEN 边都自带证据链。跑完这段，"公司 HAPPEN 事件类型"这组三元组就齐了。

## 投资数据：HAVE 与 INVEST 关系

再建投资侧。遍历 `@graph`，`@type` 为 company 的对象：取出名称、别名、创建时间、地址、申请专利（`relationship` 下的 `applyPatent`），建 Company 节点（名称取全称，挂创建时间与地址属性），merge 入库；有专利的公司遍历专利——注意专利只存了 ID，要用上节的 ID 映射翻译成专利名称，再建 Patent 节点与 `HAVE` 关系（来源：课程 Notebook 演示）：

```python
for ele in tqdm(invest_data["@graph"]):
    if ele["@type"] == "company":
        name = ele["name"]
        alterNames = ele["alterNames"]
        establishDate = ele["establishDate"]
        address = ele["address"]
        applyPatent = ele["relationship"]["applyPatent"]
        company_node = Node("Company", name=name,
                            establishDate=establishDate, address=address)
        graph.merge(company_node, "Company", "name")
        if len(applyPatent):
            for patent in applyPatent:
                patent_name = obj_by_id[patent["@id"]]["name"]   # ID -> 专利对象
                patent_node = Node("Patent", name=patent_name)
                graph.merge(patent_node, "Patent", "name")
                relationship = Relationship(company_node, "HAVE", patent_node)
                graph.create(relationship)
    elif ele["@type"] == "investor":
        investor_node = Node("Investor", name=ele["name"])
        graph.merge(investor_node, "Investor", "name")
        invest_company = ele["relationship"]["investCompany"]
        for invest in invest_company:
            comp = obj_by_id[invest["company"]]                  # ID -> 公司对象
            c_node = Node("Company", name=comp["name"],
                          establishDate=comp["establishDate"], address=comp["address"])
            graph.merge(c_node, "Company", "name")
            relationship = Relationship(investor_node, "INVEST", c_node)
            relationship['time'] = invest["time"]                # 投资时间与轮次
            relationship['round'] = invest["round"]              # 如 A轮、B轮、新三板定增
            graph.create(relationship)
```

投资者侧有个有意思的点：被投公司只存 ID，翻译成公司对象后**再建一次 Company 节点**——不必担心和事件侧建的重了，merge 按名称判重，同名的什么都不做。这就是上节预处理（ID 映射 + 名称对齐）在这一步的全部回报：两份来源迥异的数据在图里自动归并到同一批节点上。

## 五段 MATCH：查询这张图

数据入库后，用 `graph.run(cypher)` 执行查询。五个查询由浅入深（前两个是课程查询语句，`r` 变量为关系赋名以便 RETURN 其属性）：

**查询一**：发生了"业绩承诺未达标"的公司与报道标题——按事件类型名称定位节点，沿 HAPPEN 关系倒推找公司：

```cypher
MATCH (company)-[r:HAPPEN]->(e:EventType {name: "业绩承诺未达标"})
RETURN company.name as name, r.title as title
```

返回的每一行是 RETURN 里两个 key 的一条记录（公司名、标题），有些记录没有标题（值为 None）——报道缺失不影响事实成立，这正是把 title 放在关系属性而非节点上的好处。

**查询二**：名称包含"比亚迪"的公司都发生了什么事件——WHERE 里用 `CONTAINS` 做子串过滤：

```cypher
MATCH (c:Company)-[r:HAPPEN]->(e)
WHERE c.name CONTAINS "比亚迪"
RETURN c.name as name, r.title as title, e.name as event
```

课程实测返回的事件类型包括：债务增加、产品创新、利润下滑、业务合作、转型——比亚迪相关公司的关键动态一目了然。

**查询三与查询四**：一跳与两跳。查谁投资了科大讯飞；再查中瑞深圳投的公司及其发生的事件：

```cypher
MATCH (iv:Investor)-[:INVEST]->(c:Company {name: "科大讯飞股份有限公司"})
RETURN iv.name

MATCH (iv:Investor {name: "中瑞深圳"})-[:INVEST]->(c:Company)-[:HAPPEN]->(e)
RETURN iv.name, c.name, e.name
```

课程实测：投资科大讯飞的有若干机构；中瑞深圳只投了科大讯飞一家，它发生了**裁员、产品创新、股份解禁**三类事件。两跳查询把"投资关系"与"风险事件"接通——这正是 10-2 说的金融智库价值：哪个企业投资了哪个企业，那个企业又发生了什么风险。

**查询五**：反查一家公司的投资方，以及这些投资方还投了谁：

```cypher
MATCH (iv:Investor)-[:INVEST]->(c:Company {name: "杭州格象科技有限公司"})
RETURN iv.name, c.name
```

课程实测：两家投资者（宇信资本、广州基金）投资了这家杭州公司，这两家投资方又投资了另外四家公司——从一个点出发，图谱把同源资金编织的网络摊开在眼前。

查询四的两跳行走画出来就是：

```mermaid
graph LR
    IV["Investor 中瑞深圳"] -->|"INVEST"| C["Company 科大讯飞股份有限公司"]
    C -->|"HAPPEN 裁员"| E1["EventType"]
    C -->|"HAPPEN 产品创新"| E2["EventType"]
    C -->|"HAPPEN 股份解禁"| E3["EventType"]
```

一条 INVEST 边接三条 HAPPEN 边——投资风险信号顺着图结构自然浮现，不需要任何跨表 JOIN。

> 注意：本节的 py2neo 入库代码与 Cypher 查询依赖 Neo4j 服务端与 py2neo 库，本机不具备（Neo4j 未部署、Docker 镜像因网络受限无法拉取），**未在本机验证**。入库逻辑与查询语义可完整复现，见下节。

## 实测：入库逻辑与五段查询复现

下面的程序（本机 Python 3.7.4 实测）用 stdlib 模拟 py2neo 语义：`merge(node, label, key)` 按 (标签, 合并键) 判重复用节点、`create` 关系直接追加，然后按课程两段入库代码逐行复刻入库，最后按查询语义实现五段 MATCH 并输出。数据保留课程演示的真实值（雪佛龙无映射被跳过、股权质押 1100 万股、三组名称映射、比亚迪五类事件、科大讯飞三类事件、投资者名称），为让五个查询可作答补充的样例行**声明为模拟**：

```python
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
        self.edges = []   # (src, rel_type, dst, props)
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
```

本机 Python 3.7.4 实测输出：

```text
== ingest done
   Company nodes: 8 (distinct names: 8)
   EventType nodes: 9 | Patent nodes: 2 | Investor nodes: 3
   edges: HAPPEN=11 HAVE=2 INVEST=7
   unmapped subjects skipped by merge-guard: ['雪佛龙']

== Q1: MATCH (company)-[r:HAPPEN]->(e:EventType {name: '业绩承诺未达标'})
        RETURN company.name as name, r.title as title
   -> name=瑞幸咖啡北京有限公司 title=瑞幸咖啡业绩承诺公告
   -> name=珠海格力电器股份有限公司 title=None

== Q2: MATCH (c:Company)-[r:HAPPEN]->(e) WHERE c.name CONTAINS '比亚迪'
        RETURN c.name as name, r.title as title, e.name as event
   -> name=比亚迪股份有限公司 | event=债务增加 | title=比亚迪债务情况报道
   -> name=比亚迪股份有限公司 | event=产品创新 | title=比亚迪产品发布会
   -> name=比亚迪股份有限公司 | event=利润下滑 | title=None
   -> name=比亚迪股份有限公司 | event=业务合作 | title=比亚迪与丰田合作
   -> name=比亚迪股份有限公司 | event=转型 | title=None

== Q3: MATCH (iv:Investor)-[:INVEST]->(c:Company {name: '科大讯飞股份有限公司'})
        RETURN iv.name
   -> ['中瑞深圳', '宇信资本', '广州基金']

== Q4: MATCH (iv:Investor {name: '中瑞深圳'})-[:INVEST]->(c)-[:HAPPEN]->(e)
        RETURN iv.name, c.name, e.name
   -> 中瑞深圳 | 科大讯飞股份有限公司 | 裁员
   -> 中瑞深圳 | 科大讯飞股份有限公司 | 产品创新
   -> 中瑞深圳 | 科大讯飞股份有限公司 | 股份解禁

== Q5: MATCH (iv:Investor)-[:INVEST]->(c:Company {name: '杭州格象科技有限公司'})
        RETURN iv.name, c.name
   investors of target -> ['宇信资本', '广州基金']
   their other investments -> ['宇信资本 -> 科大讯飞股份有限公司', '宇信资本 -> 深圳优地科技有限公司', '广州基金 -> 科大讯飞股份有限公司', '广州基金 -> 珠海格力电器股份有限公司'] (4 pairs)
```

实测把课程的每个结论都过了一遍。**merge 判重是数据质量的地基**：事件侧与投资侧各自创建公司节点，入库完成后 Company 节点 8 个、distinct 名称也是 8——两路数据精确归并，没有一个重复节点；**映射表闸门如期生效**：没有全称映射的"雪佛龙"被跳过，图谱里只有能对齐的公司。**五段查询全部命中课程结论**：Q1 返回两条记录且一条没有标题（title=None），与课程"有些是没有 title 的"一致；Q2 里比亚迪相关公司的事件类型正是债务增加、产品创新、利润下滑、业务合作、转型五类；Q3 查出投资科大讯飞的机构；Q4 显示中瑞深圳只投科大讯飞一家、发生裁员/产品创新/股份解禁三类事件；Q5 反查出宇信资本与广州基金两家投资方，它们除去目标公司外恰好还有 4 条投资——与课程"这两投资者又投资的四家公司"对应。**两跳查询接通了投资与风险**：中瑞深圳 → 科大讯飞 → 裁员/产品创新/股份解禁，金融智库"投资关系 + 风险事件辅助决策"的价值在这条两跳路径里兑现。

## 小结

- 节点用 `graph.merge(节点, 标签, 合并键)` 入库——合并键（名称）相同即复用不重复建；关系用 `graph.create` 入库——多条并存是正常事实。节点唯一、关系可重复，是这组分寸的由来。
- 入库三段：事件侧建 EventType/Company 节点与 HAPPEN 关系（时间/数值/报道 title/content 挂关系属性，无映射的主体被跳过）；投资侧建 Company/Patent 节点与 HAVE 关系（专利 ID 经映射翻译成名称）；投资者建 Investor 节点与 INVEST 关系（投资时间与轮次挂关系属性，被投公司先经 ID 翻译再 merge 入图）。
- 五段 MATCH 由浅入深：按事件类型倒查公司（HAPPEN 关系取 r.title）、WHERE CONTAINS 子串过滤（比亚迪五类事件）、一跳查投资方、两跳打通投资与风险（中瑞深圳 → 科大讯飞 → 裁员/产品创新/股份解禁）、反查投资方再扩展一层（两家投资方另有 4 条投资）。
- 本机复现：merge 判重实测 8 个 Company 节点零重复，五段查询输出与课程结论逐条对应；py2neo 与 Neo4j 服务端未在本机验证。
- 至此，原始的报道与投资记录变成了可查询的知识图谱——下一节回答一个更根本的问题：它和向量 RAG 到底有什么区别。

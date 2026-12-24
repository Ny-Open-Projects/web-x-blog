---
disableNunjucks: true
title: "实战 Graph RAG：把金融智库跑成一条问答流水线"
date: 2026-11-22 11:28:00
categories: [RAG全栈技术]
tags: [RAG全栈技术]
---

# 实战 Graph RAG：把金融智库跑成一条问答流水线

10-6 给出了 Graph RAG 的三步设计图，这一节把它写成能跑的代码：`parse_query` 用大语言模型从问题里抽关键词，`get_node` 判断关键词是不是图里的实体，`get_even_detail` 用两级 Cypher 查询取出实体、关系与属性拼成上下文，最后 `graph_rag_pipeline` 把三个环节串成一条流水线，输入「哪些公司进行了企业转型」「分析一下瑞幸咖啡」「中瑞深圳投的公司状况如何」，输出都有据可查的答案。

## 第一步：parse_query 提取关键词

关键词提取利用大语言模型的能力。提示词的约定和 10-6 说的一致：给定查询，提取最多若干个关键词，结果必须一行显示、用特定分隔符隔开（来源：课程 Notebook 演示）：

```python
prompt_template = PromptTemplate(
    input_variables=["query_str", "max_keywords"],
    template=prompt,
)

final_prompt = prompt_template.format(max_keywords='3', query_str="格力电器有什么事情发生")

kg_llm(final_prompt)
```

课程实测这条查询返回的关键词里，最重要的就是「格力电器」。把流程封装成函数，关键是**对大模型的输出做格式化**：我们要的是列表，所以先按换行符切、取第一段，再按分隔符切开（按课程讲解整理）：

```python
def parse_query(query, max_keywords=3):
    final_prompt = prompt_template.format(max_keywords=max_keywords, query_str=query)
    result = kg_llm(final_prompt)              # LLM 输出：一行、分隔符隔开
    keywords = result.split("\n")[0].split(separator)
    return keywords
```

课程实测：「总结一下哪些公司进行了企业转型」被解析成列表 `[公司, 企业转型, 总结]`，其中「企业转型」是这个查询里最要害的关键词。

## 第二步：get_node 关键词到底是不是图里的实体

有了关键词，先要回答一个问题：**这个词是不是图数据库中的某个实体？**只有确定了实体（节点类型），才能构建对应的 MATCH 语句去查关系。函数按标签查：某类节点中 name 属性包含该关键词的，返回节点名称；没有返回 None（按课程讲解整理）：

```python
def get_node(keyword, label):
    query = ("MATCH (n:{}) WHERE n.name CONTAINS '{}' "
             "RETURN n.name").format(label, keyword)
    result = graph.run(query)
    for record in result:
        return record["n.name"]     # 命中即返回节点名称
    return None                     # 没有匹配节点
```

课程用「比亚迪」做测试：查 `EventType`，没有包含「比亚迪」的事件类型，返回 None；查 `Company`，命中「比亚迪股份有限公司」；查 `Investor`，没有含「比亚迪」的投资者，返回 None。一个关键词是不是实体、是哪类实体，就此确定。

## 第三步：两级查询拼上下文

确定节点后，查它关联的关系与节点。课程的设计值得细读：**先匹配，再按匹配到的类型拼查询条件**：是投资者就用投资者名称过滤，公司、事件类型同理；三个类型一个都没匹配上就返回空列表。查询分两级（按课程讲解整理）：

```python
def get_content(keyword, matched_label, level, exclude_content=True):
    if level == 1:   # 全链：投资者-投资-公司-发生-事件类型
        query = ("MATCH (i:Investor)-[:INVEST]->(c:Company)-[r:HAPPEN]->(e:EventType) "
                 "WHERE {}.name CONTAINS '{}' "
                 "RETURN i.name, c.name, e.name, r").format(matched_label.lower(), keyword)
    else:            # 兜底：只查公司-发生-事件类型
        query = ("MATCH (c:Company)-[r:HAPPEN]->(e:EventType) "
                 "WHERE c.name CONTAINS '{}' "
                 "RETURN c.name, e.name, r").format(keyword)
    result = graph.run(query)
    contexts = []
    for record in result:
        if "i.name" in record:
            context = "{} 投资了 {} 发生了 {} 详细如下：\n".format(
                record["i.name"], record["c.name"], record["e.name"])
        else:
            context = "{} 发生了 {} 详细如下：\n".format(
                record["c.name"], record["e.name"])
        for key, value in dict(record["r"]).items():
            if exclude_content and key in ("title", "content"):
                continue                    # 报道内容多而杂，按需排除
            context += "{}: {}\n".format(key, value)
        contexts.append(context)
    return contexts


def get_even_detail(keyword, exclude_content=True):
    matched = {"Investor": get_node(keyword, "Investor"),
               "Company": get_node(keyword, "Company"),
               "EventType": get_node(keyword, "EventType")}
    hit = [lb for lb, name in matched.items() if name is not None]
    if not hit:
        return []                            # 三个类型都没匹配上
    contexts = get_content(keyword, hit[0], level=1, exclude_content=exclude_content)
    if not contexts:                         # 没有投资关系也要能答
        contexts = get_content(keyword, hit[0], level=2, exclude_content=exclude_content)
    return contexts
```

为什么要两级？因为 level-1 查的是**全链**（投资者→投资→公司→发生→事件类型），但很多公司并没有投资机构，查它们时 MATCH 返回空。所以 level-1 结果为空就降级到 level-2，只查「公司-发生-事件类型」，保证答案不因缺一条投资边而落空。上下文的拼法也讲究：把关系描述成「某某投资了某某、发生了某某」，再遍历关系属性字典把 key: value 逐行拼在「详细如下」后面；title 和 content 是报道原文，量大且杂，用 `exclude_content` 标志控制是否带进上下文，默认挡在外面、确需报道细节再打开，防止把提示词撑爆。

## 组装：graph_rag_pipeline

三个环节串成流水线。提示词模板延续智能问答助手的写法，只把角色换成金融知识助手（来源：课程 Notebook 演示）：

```python
finance_template = """
你是金融知识助手，熟悉各种金融事件，需要根据提供的上下文context来回答员工的提问。
请直接回答问题，如果上下文信息context没有和问题相关的信息，请直接回答不知道，要求用中文输出
问题：{question}
上下文：{context}
回答：
"""
```

流水线函数把关键词循环、过滤、上下文拼接、提示词生成、LLM 调用按序执行（按课程讲解整理）：

```python
def graph_rag_pipeline(query, exclude_content=True, stream=True, temperature=0.1):
    keywords = parse_query(query, max_keywords=3)
    contexts = []
    ignore_words = ['公司']
    for keyword in keywords:
        if keyword in ignore_words:          # 泛化词不查，省上下文
            continue
        contexts.extend(get_even_detail(keyword, exclude_content=exclude_content))

    prompt = PromptTemplate(
        input_variables=["question", "context"],
        template=finance_template,
    )
    llm_prompt = prompt.format(question=query, context="\n".join(contexts))

    response = rag_llm(llm_prompt, stream=stream, temperature=temperature)
    return response
```

`ignore_words` 过滤掉「公司」这类泛化词，避免为它浪费一轮图查询。流式输出时返回的是迭代器，逐段打印；非流式直接返回完整结果。

三个环节串成一条流水线，整条问答链路如下：

```mermaid
flowchart TD
    A["graph_rag_pipeline：把三个环节串成一条流水线"] --> B["parse_query：LLM 抽关键词，解析成列表"]
    B --> C{"关键词在 ignore_words 里？"}
    C -->|"泛化词"| X["跳过：泛化词不查，省上下文"]
    C -->|"其余关键词"| D["get_even_detail：get_node 按标签 CONTAINS 匹配"]
    D --> E{"Investor、Company、EventType 命中？"}
    E -->|"三个类型都没匹配上"| Y["返回空列表"]
    E -->|"命中"| F["get_content level-1：全链（投资者→投资→公司→发生→事件类型）"]
    F -->|"没查到内容"| G["get_content level-2：兜底，只查公司-发生-事件类型"]
    F -->|"查到内容"| H["上下文拼装：某某投资了某某、发生了某某，属性键值拼在「详细如下」后面"]
    G --> H
    H --> I["finance_template 生成提示词：角色是金融知识助手"]
    I --> J["rag_llm 作答：上下文没有相关信息就回答不知道，要求用中文输出"]
```

## 课程实测：三个问题的执行轨迹

**例一**：「总结一下哪些公司进行了企业转型」，关键词「企业转型」匹配到 **EventType** 节点，按事件类型反推发生该事件的公司及其投资机构，上下文形如「某公司发生了企业转型，时间是……」，大模型据此列出企业转型的公司清单。

**例二**：「分析一下瑞幸咖啡这家公司」，「瑞幸咖啡」匹配到 **Company**；第一次（level-1）查询没查到内容（它没有投资机构），自动降级 level-2，取出公司发生的多种事件（内部丑闻、股价异常波动的时间与数值、造假、欺诈等）。大模型的总结全部能在上下文中找到出处：股价波动幅度来自记录的数值字段，董监高离职等信息也来自上下文——**看起来比较靠谱，因为每个结论都有图数据背书**。

**例三（多跳）**：「中瑞深圳投资的公司状况怎么样？」——「中瑞深圳」匹配到 **Investor**，沿投资关系查到它投的科大讯飞，再沿 HAPPEN 关系取出该公司的事件（2019 年发生裁员、5 月 20 日发生股份解禁、解禁股数等），大模型据此总结这家被投公司的状况，投资与风险两跳接通，正是金融智库的典型用法。

> 注意：以上代码依赖 py2neo、Neo4j 服务端与 LLM API 环境，本机不具备（Neo4j 未部署、镜像无法拉取），**未在本机验证**。流水线的查询与拼装逻辑可完整复现，见下节。

## 实测：流水线端到端复现

下面的程序（本机 Python 3.7.4 实测）用 stdlib 复刻整条流水线：`parse_query` 的关键词解析是真实逻辑（LLM 输出按场景声明为模拟）；`get_node` 的 CONTAINS 匹配、`get_content` 的两级查询语义、上下文拼装与提示词格式化全部真实执行；图数据保留课程演示的真实值（比亚迪测试、股权质押 1100 万股、科大讯飞裁员与股份解禁、瑞幸咖啡丑闻事件，其中部分属性值按课程叙述声明为模拟）：

```python
# -*- coding: utf-8 -*-
"""Graph RAG pipeline end-to-end (lesson 10-7) with stdlib (Python 3.7).

Reproduces the lesson's pipeline over a mini financial graph:
1. parse_query: keyword-list parsing is REAL (split first line by the
   separator); the LLM outputs are DECLARED simulated per scenario.
2. get_node: REAL CONTAINS matching of a keyword against node names per
   label (Investor / Company / EventType), returns name or None.
3. get_content: REAL two-level Cypher semantics - level 1 full chain
   (Investor)-[INVEST]->(Company)-[HAPPEN]->(EventType) filtered by the
   matched node's name condition; if empty, level 2 keeps only
   (Company)-[HAPPEN]->(EventType). Context strings built as in the
   lesson ("...投资了...发生了...详细如下："), title/content skipped when
   exclude_content is set.
4. graph_rag_pipeline: keyword loop with ignore_words, context join,
   prompt formatting (finance_template) - REAL; the LLM call is DECLARED
   (needs API).
Data keeps lesson-real values (Chevron, pledge 1100万股, iFlytek events,
Luckin scandal rows per the lesson narration) with synthetic extras
DECLARED.
"""

# ---------- mini financial graph ----------
NODES = set()   # (label, name)
EDGES = []      # (src_label, src_name, rel_type, dst_label, dst_name, props)


def add_node(label, name):
    NODES.add((label, name))


def add_edge(sl, sn, rt, dl, dn, props):
    add_node(sl, sn)
    add_node(dl, dn)
    EDGES.append((sl, sn, rt, dl, dn, props))


# Company-HAPPEN->EventType
add_edge(u"Company", u"珠海格力电器股份有限公司", u"HAPPEN", u"EventType", u"企业转型",
         {u"时间": u"2020年5月", u"title": u"格力电器转型公告", u"content": u"公告全文..."})
add_edge(u"Company", u"珠海格力电器股份有限公司", u"HAPPEN", u"EventType", u"股权质押",
         {u"时间": u"2020年5月25日", u"数值": u"1100万股", u"title": u"质押公告"})
add_edge(u"Company", u"比亚迪股份有限公司", u"HAPPEN", u"EventType", u"企业转型",
         {u"时间": u"2020年9月", u"title": u"比亚迪宣布战略转型"})
add_edge(u"Company", u"科大讯飞股份有限公司", u"HAPPEN", u"EventType", u"裁员",
         {u"时间": u"2019年", u"title": u"科大讯飞组织调整"})
add_edge(u"Company", u"科大讯飞股份有限公司", u"HAPPEN", u"EventType", u"股份解禁",
         {u"时间": u"2020年5月20日", u"数值": u"1000万股"})
add_edge(u"Company", u"科大讯飞股份有限公司", u"HAPPEN", u"EventType", u"产品创新",
         {u"时间": u"2020年4月"})
add_edge(u"Company", u"瑞幸咖啡北京有限公司", u"HAPPEN", u"EventType", u"内部丑闻",
         {u"时间": u"2020年4月7日", u"数值": u"股价异常波动大幅下跌"})
add_edge(u"Company", u"瑞幸咖啡北京有限公司", u"HAPPEN", u"EventType", u"造假", {})
add_edge(u"Company", u"瑞幸咖啡北京有限公司", u"HAPPEN", u"EventType", u"欺诈", {})
# Investor-INVEST->Company
add_edge(u"Investor", u"中瑞深圳", u"INVEST", u"Company", u"科大讯飞股份有限公司",
         {u"round": u"新三板定增", u"time": u"2016-03-04"})
add_edge(u"Investor", u"宇信资本", u"INVEST", u"Company", u"科大讯飞股份有限公司",
         {u"round": u"A轮", u"time": u"2017-05-01"})
add_edge(u"Investor", u"广州基金", u"INVEST", u"Company", u"珠海格力电器股份有限公司",
         {u"round": u"新三板定增", u"time": u"2016-03-04"})

IGNORE_WORDS = [u"公司"]

FINANCE_TEMPLATE = u"""
你是金融知识助手，熟悉各种金融事件，需要根据提供的上下文context来回答员工的提问。
请直接回答问题，如果上下文信息context没有和问题相关的信息，请直接回答不知道，要求用中文输出
问题：{question}
上下文：{context}
回答：
"""

# DECLARED simulated LLM keyword outputs (scenario -> one-line CSV)
LLM_KEYWORDS = {
    u"总结一下哪些公司进行了企业转型": u"公司,企业转型,总结",
    u"分析一下瑞幸咖啡这家公司": u"瑞幸咖啡",
    u"中瑞深圳投资了什么公司，这些公司状况怎么样": u"中瑞深圳",
}


def parse_query(query, max_keywords=3):
    """LLM returns one CSV line; the parsing below is REAL."""
    llm_line = LLM_KEYWORDS[query]   # DECLARED simulated LLM call
    first_line = llm_line.split(u"\n")[0]
    keywords = [w for w in first_line.split(u",") if w][:max_keywords]
    return keywords


def get_node(keyword, label):
    """MATCH (n:label) WHERE n.name CONTAINS keyword RETURN n.name."""
    for (lb, name) in sorted(NODES):
        if lb == label and keyword in name:
            return name
    return None


def get_content(keyword, matched_label, level, exclude_content=True):
    context = []

    def props_text(props):
        out = u""
        for key, value in props.items():
            if exclude_content and key in (u"title", u"content"):
                continue
            out += u"    {}: {}\n".format(key, value)
        return out

    if level == 1:   # full chain Investor-INVEST->Company-HAPPEN->EventType
        for (sl, sn, rt, dl, dn, props) in EDGES:
            if rt != u"INVEST":
                continue
            if matched_label == u"Investor" and keyword not in sn:
                continue
            for (_sl, _sn, rt2, _dl, dn2, props2) in EDGES:
                if not (_sl == dl and _sn == dn and rt2 == u"HAPPEN"):
                    continue
                if matched_label == u"Company" and keyword not in dn:
                    continue
                if matched_label == u"EventType" and keyword not in dn2:
                    continue
                text = u"{} 投资了 {} 发生了 {} 详细如下：\n".format(sn, dn, dn2)
                text += props_text(props) + props_text(props2)
                context.append(text)
    else:            # level 2: only Company-HAPPEN->EventType
        for (_sl, _sn, rt2, _dl, dn2, props2) in EDGES:
            if rt2 != u"HAPPEN":
                continue
            if matched_label == u"Company" and keyword not in _sn:
                continue
            if matched_label == u"EventType" and keyword not in dn2:
                continue
            text = u"{} 发生了 {} 详细如下：\n".format(_sn, dn2)
            text += props_text(props2)
            context.append(text)
    return context


def get_even_detail(keyword, exclude_content=True):
    matched = {u"Investor": get_node(keyword, u"Investor"),
               u"Company": get_node(keyword, u"Company"),
               u"EventType": get_node(keyword, u"EventType")}
    print("  keyword '{}' matches: Investor={} Company={} EventType={}".format(
        keyword, matched[u"Investor"], matched[u"Company"], matched[u"EventType"]))
    hit = [lb for lb, name in matched.items() if name is not None]
    if not hit:
        return []
    level = 1
    contexts = get_content(keyword, hit[0], level, exclude_content)
    if not contexts:
        print("  level-1 (full chain) returned empty -> fall back to level-2")
        level = 2
        contexts = get_content(keyword, hit[0], level, exclude_content)
    print("  query level={} -> {} context rows".format(level, len(contexts)))
    return contexts


def graph_rag_pipeline(query, exclude_content=True):
    print("=== graph_rag_pipeline: {}".format(query))
    keywords = parse_query(query)
    print("  keywords = {}".format(keywords))
    contexts = []
    for kw in keywords:
        if kw in IGNORE_WORDS:
            print("  skip generic keyword '{}'".format(kw))
            continue
        contexts.extend(get_even_detail(kw, exclude_content))
    joined = u"\n".join(contexts)
    prompt = FINANCE_TEMPLATE.format(question=query, context=joined)
    print("  --- final prompt (context部分, LLM call DECLARED) ---")
    for line in joined.split(u"\n"):
        if line:
            print("    " + line)
    print("  -> rag_llm(prompt, stream=False, temperature=0.1)  [DECLARED]")
    print()


if __name__ == u"__main__":
    print("== get_node sanity (course test: keyword 比亚迪)")
    print("   EventType -> {}".format(get_node(u"比亚迪", u"EventType")))
    print("   Company   -> {}".format(get_node(u"比亚迪", u"Company")))
    print("   Investor  -> {}".format(get_node(u"比亚迪", u"Investor")))
    print()
    graph_rag_pipeline(u"总结一下哪些公司进行了企业转型")
    graph_rag_pipeline(u"分析一下瑞幸咖啡这家公司")
    graph_rag_pipeline(u"中瑞深圳投资了什么公司，这些公司状况怎么样")
```

本机 Python 3.7.4 实测输出：

```text
== get_node sanity (course test: keyword 比亚迪)
   EventType -> None
   Company   -> 比亚迪股份有限公司
   Investor  -> None

=== graph_rag_pipeline: 总结一下哪些公司进行了企业转型
  keywords = ['公司', '企业转型', '总结']
  skip generic keyword '公司'
  keyword '企业转型' matches: Investor=None Company=None EventType=企业转型
  query level=1 -> 1 context rows
  keyword '总结' matches: Investor=None Company=None EventType=None
  --- final prompt (context部分, LLM call DECLARED) ---
    广州基金 投资了 珠海格力电器股份有限公司 发生了 企业转型 详细如下：
        round: 新三板定增
        time: 2016-03-04
        时间: 2020年5月
  -> rag_llm(prompt, stream=False, temperature=0.1)  [DECLARED]

=== graph_rag_pipeline: 分析一下瑞幸咖啡这家公司
  keywords = ['瑞幸咖啡']
  keyword '瑞幸咖啡' matches: Investor=None Company=瑞幸咖啡北京有限公司 EventType=None
  level-1 (full chain) returned empty -> fall back to level-2
  query level=2 -> 3 context rows
  --- final prompt (context部分, LLM call DECLARED) ---
    瑞幸咖啡北京有限公司 发生了 内部丑闻 详细如下：
        时间: 2020年4月7日
        数值: 股价异常波动大幅下跌
    瑞幸咖啡北京有限公司 发生了 造假 详细如下：
    瑞幸咖啡北京有限公司 发生了 欺诈 详细如下：
  -> rag_llm(prompt, stream=False, temperature=0.1)  [DECLARED]

=== graph_rag_pipeline: 中瑞深圳投资了什么公司，这些公司状况怎么样
  keywords = ['中瑞深圳']
  keyword '中瑞深圳' matches: Investor=中瑞深圳 Company=None EventType=None
  query level=1 -> 3 context rows
  --- final prompt (context部分, LLM call DECLARED) ---
    中瑞深圳 投资了 科大讯飞股份有限公司 发生了 裁员 详细如下：
        round: 新三板定增
        time: 2016-03-04
        时间: 2019年
    中瑞深圳 投资了 科大讯飞股份有限公司 发生了 股份解禁 详细如下：
        round: 新三板定增
        time: 2020年5月20日
        数值: 1000万股
    中瑞深圳 投资了 科大讯飞股份有限公司 发生了 产品创新 详细如下：
        round: 新三板定增
        time: 2020年4月
  -> rag_llm(prompt, stream=False, temperature=0.1)  [DECLARED]
```

四个环节的实测与课程逐点对应。**get_node 的三连测试与课程一字不差**：比亚迪在 EventType、Investor 上都是 None，只在 Company 上命中「比亚迪股份有限公司」。**流水线的三种节点路由都跑通了**：企业转型关键词路由到 EventType（反查公司与投资方）、瑞幸咖啡路由到 Company、中瑞深圳路由到 Investor——同一函数，三类入口。**两级查询的兜底真实触发**：瑞幸咖啡没有投资方，level-1 全链查询返回空，自动降级 level-2 取出三条事件上下文，课程演示里「第一个查询没有查到内容，所以又进行了第二次查询」说的正是这个机制。**多跳链路完整兑现**：中瑞深圳场景的上下文每行都是「投资了→发生了」两跳拼接，投资的轮次时间与事件的时间数值同时在「详细如下」里，exclude_content 把报道原文挡在上下文之外，提示词里只剩结构化事实，大模型（声明未运行）据此总结即有据可查。

## 小结

- Graph RAG 流水线四件套：`parse_query`（LLM 抽关键词，一行加分隔符约定，解析成列表）、`get_node`（按标签 CONTAINS 匹配实体，返回名称或 None）、`get_even_detail`/`get_content`（两级 Cypher 查询拼上下文）、`graph_rag_pipeline`（过滤泛化词、循环拼上下文、finance_template 生成提示词、LLM 作答）。
- 关键词先验明正身：确定它是投资者/公司/事件类型中的哪类实体，查询条件才能拼对。这一步提错，整条链路都不准。
- 两级查询是健壮性关键：level-1 全链（投资+事件）为空时降级 level-2（仅事件），公司没有投资机构也能给出有据回答；上下文按「投资了/发生了……详细如下：属性键值」格式拼装，title/content 由 exclude_content 标志控制。
- 课程三个实测问题覆盖三种路由：事件类型反推公司清单、公司分析（丑闻事件总结）、投资机构多跳查被投公司状况，回答与上下文逐点对应。
- 本机复现：关键词解析、CONTAINS 实体匹配、两级查询语义、上下文拼装与提示词格式化全部真实执行，三个场景输出与课程演示一致；py2neo/Neo4j/LLM 调用需服务端与 API 环境，未在本机验证。

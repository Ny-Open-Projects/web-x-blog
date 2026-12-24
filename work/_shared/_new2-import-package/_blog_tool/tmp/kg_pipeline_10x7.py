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

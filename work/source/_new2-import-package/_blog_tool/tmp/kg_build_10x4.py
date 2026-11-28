# -*- coding: utf-8 -*-
"""Financial KG preprocessing pipeline (lesson 10-4) with stdlib (Python 3.7).

Reproduces the lesson's data pipeline before graph building:
1. parse IREE JSONL event records (one JSON per line)
2. load the invest-on-invent JSON (@graph with investor/company/patent)
3. build ID->object dictionaries, resolve investor->company, company->patents
4. extract event-side company names (主体) with a dirty-value filter
5. align event names to invest-side full names by substring containment
All sample values follow the lesson's demonstrated shapes; where the lesson
shows real records the values are kept, extra sample rows are DECLARED
synthetic for pipeline demonstration.
"""
import json

# ---------- 1. IREE event records in JSONL form (one JSON object per line) ----------
IREE_LINES = [
    u'{"title": "雪佛龙计划大规模裁员 约6000个工作岗位面临风险", "content": "北京时间28日消息，雪佛龙计划今年将全球员工人数削减10%至15%...", "label": [{"event_type": "裁员", "arguments": [{"主体": "雪佛龙", "时间": "北京时间28日"}]}]}',
    u'{"title": "格力电器股权质押公告", "content": "格力电器公告显示...", "label": [{"event_type": "股权质押", "arguments": [{"主体": "格力电器", "时间": "2020年5月25日", "数值": "1100万股"}]}]}',
    u'{"title": "瑞幸咖啡发布新门店计划", "content": "瑞幸咖啡宣布...", "label": [{"event_type": "门店扩张", "arguments": [{"主体": "瑞幸咖啡", "时间": "2021年6月"}]}]}',
    u'{"title": "小米发布季度财报", "content": "小米发布财报显示...", "label": [{"event_type": "财报发布", "arguments": [{"主体": "小米", "时间": "2020年8月"}]}]}',
    u'{"title": "某行业报告提及新产业", "content": "报告中提到...", "label": [{"event_type": "行业动态", "arguments": [{"主体": "新产业", "时间": "2019年"}]}]}',
]

IGNORE_NAMES = [u'电器', u'600万股', u'公司', u'135万元', u'2018年', u'新产业']

# ---------- 2. invest-on-invent KG JSON (@graph JSON-LD style) ----------
INVEST_JSON = {
    u"@graph": [
        {u"@id": u"inv_1", u"@type": u"investor", u"name": u"某投资机构",
         u"investment": [{u"company": u"co_1002", u"round": u"新三板定增",
                          u"time": u"2016-03-04"}]},
        {u"@id": u"co_1001", u"@type": u"company", u"name": u"小米科技有限公司",
         u"alias": [u"小米"], u"created": u"2010-04-01", u"address": u"北京",
         u"patents": [u"pat_9001"]},
        {u"@id": u"co_1002", u"@type": u"company", u"name": u"珠海格力电器股份有限公司",
         u"alias": [], u"created": u"1991-06-28", u"address": u"珠海",
         u"patents": []},
        {u"@id": u"co_1003", u"@type": u"company", u"name": u"瑞幸咖啡北京有限公司",
         u"alias": [], u"created": u"2017-10-01", u"address": u"北京",
         u"patents": []},
        {u"@id": u"pat_9001", u"@type": u"patent", u"name": u"一种快速充电方法",
         u"ptype": u"发明专利"},
    ]
}


def parse_jsonl(lines):
    """The lesson's event parsing: one json.loads per line."""
    data = []
    for line in lines:
        data.append(json.loads(line))
    return data


def extract_event_companies(event_data):
    """Walk label -> arguments -> 主体, skipping dirty values."""
    names = {}
    skipped = []
    for data in event_data:
        for label in data["label"]:
            if "arguments" not in label:
                continue
            for arg in label["arguments"]:
                for key, value in arg.items():
                    if key == u"主体":
                        if value in IGNORE_NAMES:
                            skipped.append(value)
                            continue
                        names[value] = 1
    return names, skipped


def build_id_map(invest_data):
    """ID -> object dictionary for companies and patents."""
    id_map = {}
    for ele in invest_data[u"@graph"]:
        id_map[ele[u"@id"]] = ele
    return id_map


def align_names(event_names, invest_names):
    """Event-side short name -> list of invest-side full names (containment)."""
    mapping = {}
    for short in event_names:
        fulls = [full for full in invest_names if short in full]
        if fulls:
            mapping[short] = fulls
    return mapping


if __name__ == u"__main__":
    print("== 1. parse IREE JSONL event data")
    event_data = parse_jsonl(IREE_LINES)
    rec = event_data[1]
    print("   record[1]: title='{}'".format(rec[u"title"]))
    lab = rec[u"label"][0]
    print("   event_type={} arguments={}".format(lab[u"event_type"], lab[u"arguments"]))

    print("== 2. load invest-on-invent JSON")
    invest_data = INVEST_JSON
    counts = {}
    for ele in invest_data[u"@graph"]:
        counts[ele[u"@type"]] = counts.get(ele[u"@type"], 0) + 1
    print("   @graph entity types: {}".format(counts))
    inv = invest_data[u"@graph"][0]
    print("   investor sample: name={} investment={}".format(
        inv[u"name"], inv[u"investment"]))

    print("== 3. ID -> object map, resolve ids to real entities")
    id_map = build_id_map(invest_data)
    inv_c = id_map[inv[u"investment"][0][u"company"]]
    print("   investor '{}' -> company '{}' (by id {})".format(
        inv[u"name"], inv_c[u"name"], inv[u"investment"][0][u"company"]))
    comp = id_map[u"co_1001"]
    pats = [id_map[p][u"name"] for p in comp[u"patents"]]
    print("   company '{}' patents -> {}".format(comp[u"name"], pats))
    print("   company '{}' patents -> {} (none held)".format(
        id_map[u"co_1002"][u"name"], id_map[u"co_1002"][u"patents"]))

    print("== 4. extract event-side company names (主体) with dirty filter")
    names, skipped = extract_event_companies(event_data)
    print("   kept: {}".format(sorted(names.keys())))
    print("   skipped as dirty values: {}".format(skipped))

    print("== 5. invest-side company full names")
    invest_names = [ele[u"name"] for ele in invest_data[u"@graph"]
                    if ele[u"@type"] == u"company"]
    print("   {}".format(invest_names))

    print("== 6. align: event short name -> invest full name (containment)")
    mapping = align_names(sorted(names.keys()), invest_names)
    for short, fulls in sorted(mapping.items()):
        print("   '{}' -> {}{}".format(short, fulls, "  (one-to-many)" if len(fulls) > 1 else ""))

    print("== 7. graph model: 4 entities, 3 relations")
    print("   entities: company | event_type | investor | patent")
    print("   company -[:HAPPENED {time, value, title, content}]-> event_type")
    print("   investor -[:INVESTED {round, time}]-> company")
    print("   company -[:OWNS]-> patent")
    print("   final names use the invest-side full names (以全称为准)")

# -*- coding: utf-8 -*-
"""Requirements coverage matrix + structured rule lookup (stdlib, 3.7).

Part 1: requirement-tracing — every demo question must be covered by some
        data source; uncovered questions mark the baseline's boundary.
Part 2: the travel-expense table (mirrors the lesson's PDF table, simulated
        data) stored structurally answers rule questions exactly.
"""
SOURCES = [
    {"id": "S1", "name": u"员工手册", "fmt": u"PDF 含表格", "answers": [u"年假", u"病假", u"考勤"], "challenge": u"PDF 表格提取"},
    {"id": "S2", "name": u"差旅费用标准", "fmt": u"PDF 含表格", "answers": [u"城市间交通费", u"伙食补助", u"市内交通"], "challenge": u"PDF 表格提取"},
    {"id": "S3", "name": u"差旅住宿明细", "fmt": u"Excel 合并单元格", "answers": [u"住宿限额"], "challenge": u"合并单元格读取"},
]

QUESTIONS = [u"年假有几天", u"城市间交通费怎么报", u"住宿限额是多少", u"机房权限怎么申请"]

# vision 表格的结构化存储（模拟数据）：交通工具 -> 规定等级/备注
TRANSPORT_RULES = {
    u"火车（含高铁、动车、全列软卧）": u"一等座 / 二等座（按职级）",
    u"轮船（不含超豪华游轮）": u"一等舱 / 二等舱（按职级）",
    u"飞机（不含超豪华私人飞机）": u"头等舱 / 经济舱（按职级）",
}


def coverage(question):
    hits = [s["id"] for s in SOURCES if any(k in question for k in s["answers"])]
    return hits


if __name__ == "__main__":
    print("=== part 1: requirement coverage matrix ===")
    for q in QUESTIONS:
        ids = coverage(q)
        if ids:
            ch = ", ".join(s["challenge"] for s in SOURCES if s["id"] in ids)
            print("  [COVERED]   {} -> {} (challenge: {})".format(q, ids, ch))
        else:
            print("  [UNCOVERED] {} -> out of baseline scope, add data source later".format(q))

    print()
    print("=== part 2: structured travel-rule lookup (simulated table) ===")
    for vehicle, rule in TRANSPORT_RULES.items():
        print("  {} -> {}".format(vehicle, rule))

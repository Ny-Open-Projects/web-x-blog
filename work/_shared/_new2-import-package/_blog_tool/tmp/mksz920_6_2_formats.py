# -*- coding: utf-8 -*-
"""One fact, three formats, three parsing difficulties (pure stdlib, 3.7).

The same "annual leave = 5 days" knowledge stored as:
  1) JSON  (structured)   -> field access, zero text rules
  2) Markdown (semi-structured) -> one regex rule over clean lines
  3) plain TXT (unstructured with header/footer noise) -> clean first, then regex
All payloads are simulated sample data (declared); parsing code is real.
"""
import json
import re

# --- 1) structured: JSON -----------------------------------------------
JSON_PAYLOAD = {
    "policy": "annual_leave",
    "entitlement_days": 5,
    "unit": u"paid days",
    "condition": u"one year of service",
}

# --- 2) semi-structured: Markdown --------------------------------------
MARKDOWN = u"""# 员工手册（2024 版）
## 考勤与休假
入职满一年可享 **5 天** 带薪年假。
## 报销
报销需发票与主管审批。
"""

# --- 3) unstructured: plain text with page furniture --------------------
TXT = u"""=== 第 1 页 ===
【企业员工手册 · 内部资料 请勿外传】
入职满一年可享5天带薪年假。未尽事宜以人事部解释为准。
=== 页脚：第 1 页 / 共 1 页 ==="""


def parse_json():
    """结构化：字段即语义，直接取值，无需文本规则。"""
    return JSON_PAYLOAD["entitlement_days"], JSON_PAYLOAD["unit"]


def parse_markdown():
    """半结构化：行是干净的，但需要一条正则规则从句子里取数。"""
    m = re.search(u"(\d+)\s*天", MARKDOWN)
    return int(m.group(1)), u"paid days"


def parse_txt():
    """非结构化：先洗掉页眉页脚噪声，再用同样的正则取数。"""
    lines = []
    for line in TXT.splitlines():
        if line.startswith(u"===") or line.startswith(u"【"):
            continue  # drop page header/footer/notice noise
        lines.append(line)
    cleaned = u"\n".join(lines)
    m = re.search(u"(\d+)\s*天", cleaned)
    return int(m.group(1)), u"paid days"


if __name__ == "__main__":
    d, u_ = parse_json()
    print("JSON       -> days={} unit=\"{}\"  (rules needed: 0, pure field access)".format(d, u_))
    d, u_ = parse_markdown()
    print("Markdown   -> days={} unit=\"{}\"  (rules needed: 1 regex)".format(d, u_))
    d, u_ = parse_txt()
    print("TXT noisy  -> days={} unit=\"{}\"  (rules needed: noise filter + regex)".format(d, u_))

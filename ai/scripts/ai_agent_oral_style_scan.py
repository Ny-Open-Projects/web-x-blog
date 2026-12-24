#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""成稿「口播腔 / 机翻噪音」残留扫描（独立于双门禁的内容体检）。

双门禁管的是结构、标点、代码；**口播腔是内容层问题，门禁抓不到**。
契约 v4 明确要求旧成品的口播腔必须改写：
「本篇我们一起来…」「打开 IDE 我们来去实现…」「这样子的话就没问题了」
这类句子一律换成技术陈述句。

同时扫机翻术语残留：Lention/Lintent/链信（LangChain）、IEG/IAG（人名与课程上下文）、
干三干（text-embedding-3-small）等。

注意两个**已知误报**，脚本已排除：
  * 「慕小课」是课程示例里的人名，账本源码里就是这个写法，**必须保留**；
  * 「调用链信息」里的「链信」不是机翻的「链信（LangChain）」，用前后文判定。

用法：
    $PY ai/scripts/ai_agent_oral_style_scan.py            # 全库扫描
    $PY ai/scripts/ai_agent_oral_style_scan.py --chapter 7-2
"""
import argparse
import json
import os
import re

COURSE = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
V2 = os.path.join(COURSE, "target_v2")
MP4MAP = os.path.join(COURSE, "graph", "mp4_blog_map.json")

PATTERNS = [
    ("本篇我们", r"本篇我们"),
    ("我们一起来", r"我们一起来"),
    ("这样子的话", r"这样子的话"),
    ("没问题了", r"没问题了"),
    ("接下来我们", r"接下来我们"),
    ("我们来看", r"我们来看"),
    ("首先我们", r"首先我们"),
    ("我们接下来", r"我们接下来"),
    ("打开IDE", r"打开\s*IDE"),
    ("IDE我们", r"IDE\s*我们"),
    ("机翻Lention", r"Lention|Lintent"),
    ("机翻链信", r"(?<!调用)链信(?!接)"),
    ("机翻IEG", r"\bIEG\b"),
    ("机翻IAG", r"\bIAG\b"),
    ("机翻干三干", r"干三干"),
]


def strip_fences(text):
    """去掉代码围栏内容（代码里的口播腔不算正文残留）。"""
    out, in_fence = [], False
    for line in text.split("\n"):
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
            out.append("")
        elif in_fence:
            out.append("")
        else:
            out.append(line)
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--chapter", help="只扫某章前缀，如 7-2")
    args = ap.parse_args()

    mp = json.load(open(MP4MAP, encoding="utf-8"))
    total = 0
    hits = []
    for rec in mp:
        lid = rec["lesson_id"]
        if args.chapter and not lid.startswith(args.chapter + "-"):
            continue
        path = os.path.join(V2, rec["blog"])
        if not os.path.exists(path):
            continue
        total += 1
        body = strip_fences(open(path, encoding="utf-8").read())
        for name, pat in PATTERNS:
            for m in re.finditer(pat, body):
                line_no = body[:m.start()].count("\n") + 1
                ctx = body.split("\n")[line_no - 1].strip()[:60]
                hits.append((lid, name, line_no, ctx))
    print("扫描 %d 篇成稿，命中 %d 处" % (total, len(hits)))
    if not hits:
        print("[OK] 无口播腔 / 机翻噪音残留")
        return 0
    for lid, name, ln, ctx in hits:
        print("  %-8s %-12s 行%-5d %s" % (lid, name, ln, ctx))
    print("[FAIL] 命中 %d 处，需改写" % len(hits))
    return 1


if __name__ == "__main__":
    raise SystemExit(main())

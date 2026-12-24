#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""断点表统计：计数 + 前 N 个 pending（自然序）。

持久路径版本，替代历史上被 /tmp 清理的 /tmp/prog_stats.py。
用法: python3 ai/scripts/prog_stats.py [N]
"""
import sys
from collections import Counter

PROG = "/Volumes/XDISK X9/学习/AI/done/other/xxx/慕课网体系课-AI Agent全栈开发工程师【完结】/target_v2/_PROGRESS.md"
N = int(sys.argv[1]) if len(sys.argv) > 1 else 14

rows = []
for ln in open(PROG, encoding="utf-8"):
    if not ln.startswith("|"):
        continue
    c = [x.strip() for x in ln.strip().strip("|").split("|")]
    if len(c) < 5:
        continue
    if c[0] in ("状态",) or set(c[0]) <= set("-"):
        continue
    rows.append(c)

print("总数据行 %d" % len(rows))
print(Counter(r[0] for r in rows))


def k(s):
    try:
        return [int(x) for x in s.split("-")]
    except Exception:
        return [999, 999, 999]


pend = [r for r in rows if r[0] == "pending"]
pend.sort(key=lambda r: k(r[1]))
print("--- 前 %d 个 pending ---" % N)
for r in pend[:N]:
    print("  %-8s | %-46s | 块 %s" % (r[1], r[2], r[3]))

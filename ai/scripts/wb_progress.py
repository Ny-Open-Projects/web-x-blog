#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""断点表写回：python3 wb_progress.py <lid> <out_name> [done|skip] [note]
严格按行替换，保留行尾 \n，写后自检行粘连与重复讲次。
持久路径版本（替代历史上被 /tmp 清理的 /tmp/wb_progress.py）。
"""
import sys, os, shutil, datetime

PROG = "/Volumes/XDISK X9/学习/AI/done/other/xxx/慕课网体系课-AI Agent全栈开发工程师【完结】/target_v2/_PROGRESS.md"

lid = sys.argv[1]
out = sys.argv[2]
status = sys.argv[3] if len(sys.argv) > 3 else "done"
note = sys.argv[4] if len(sys.argv) > 4 else ""

raw = open(PROG, "r", encoding="utf-8").read()
trailing_nl = raw.endswith("\n")
lines = raw.split("\n")
if trailing_nl:
    lines = lines[:-1]

bak = PROG + ".bak-wb-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
shutil.copy2(PROG, bak)

hit = 0
for i, ln in enumerate(lines):
    if not ln.startswith("|"):
        continue
    c = [x.strip() for x in ln.strip().strip("|").split("|")]
    if len(c) < 5 or c[1] != lid:
        continue
    c[0] = status
    c[4] = note if note else (out if status == "done" else note)
    lines[i] = "| " + " | ".join(c) + " |"
    hit += 1

if hit != 1:
    raise SystemExit("期望命中 1 行，实际 %d 行，已中止（备份 %s）" % (hit, bak))

open(PROG, "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")

raw2 = open(PROG, "r", encoding="utf-8").read()
L2 = raw2.split("\n")
bad = [i + 1 for i, l in enumerate(L2) if l.startswith("|") and l.count("|") < 5]
lids = []
dupe = []
for l in L2:
    if not l.startswith("|"):
        continue
    c = [x.strip() for x in l.strip().strip("|").split("|")]
    if len(c) < 5 or c[0] in ("状态",) or set(c[0]) <= set("-"):
        continue
    if c[1] in lids:
        dupe.append(c[1])
    lids.append(c[1])
print("写回 %s -> %s ; 行数 %d ; 列数异常行 %s ; 重复讲次 %s ; 备份 %s"
      % (lid, status, len(L2), bad or "无", dupe or "无", os.path.basename(bak)))
print("该行现为: " + [l for l in L2 if lid in l and l.startswith("|")][0])

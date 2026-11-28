#!/usr/bin/env python3
"""Phase 4 机械层（skill blog-deai-polish §3/§8）：5 门新课 331 篇。

- ASCII 双引号: 行内代码掩码后跨段 toggle 配对 → 「」；该行非代码段引号数为奇数则整行跳过（记录）
- 弯引号 “”‘’ 直接替换（方向性，无需配对）
- `**词**——` → `**词**：`（行内代码感知）
- 三类不动: 代码围栏内 / 表格行 / 行内代码段内
跑完复扫。输出 ai/memory/new2-baseline/mech-phase4.md
"""
import glob
import os
import re

WORK = "/Users/Wang/Code/github/web-x-blog/work/target"
OUT = "/Users/Wang/Code/github/web-x-blog/ai/memory/new2-baseline/mech-phase4.md"
DIRS = ["mksz737", "mksz920", "mksz948", "mksz952", "mksz1009"]

stat = {"quote_pairs": 0, "quote_skip_lines": 0, "dash_label": 0, "curly": 0}
skip_log = []


def process_line(line):
    """对单行做引号与标签破折号转换，行内代码段掩码处理。返回 (newline, kind)。"""
    segs = re.split(r"(`[^`]*`)", line)
    changed = False
    # 1 弯引号直接替换（非代码段）
    for i, s in enumerate(segs):
        if i % 2 == 0 and s:
            n = len(re.findall(r"[“”‘’]", s))
            if n:
                segs[i] = re.sub(r"“", "「", re.sub(r"”", "」", re.sub(r"‘", "『", re.sub(r"’", "』", s))))
                stat["curly"] += n
                changed = True
    # 2 ASCII " 配对 toggle（非代码段，跨段连续分配）
    idxs = [i for i in range(0, len(segs), 2)]
    n_quote = sum(segs[i].count('"') for i in idxs)
    if n_quote % 2 == 1:
        stat["quote_skip_lines"] += 1
        skip_log.append(line.rstrip())
        return line, None
    toggle = 0
    for i in idxs:
        out = []
        for ch in segs[i]:
            if ch == '"':
                out.append("「" if toggle % 2 == 0 else "」")
                toggle += 1
                changed = True
            else:
                out.append(ch)
        segs[i] = "".join(out)
    stat["quote_pairs"] += toggle
    # 3 **词**—— → **词**：
    s = "".join(segs)
    s2 = re.sub(r"(\*\*[^*]+?\*\*)——", r"\1：", s)
    if s2 != s:
        stat["dash_label"] += 1
        changed = True
    return s2, ("chg" if changed else None)


FILES = [p for d in DIRS for p in glob.glob(os.path.join(WORK, d, "[0-9]*-*.md"))]
for p in FILES:
    raw = open(p, encoding="utf-8").read()
    body_start = re.match(r"^---\n.*?\n---\n", raw, flags=re.S)
    head = raw[: body_start.end()] if body_start else ""
    body = raw[body_start.end():] if body_start else raw
    out_lines, fence = [], None
    for line in body.splitlines(keepends=True):
        nl = line.rstrip("\n")
        m = re.match(r"^(`{3,})\s*(\S*)", nl)
        if m:
            tok = len(m.group(1))
            if fence is None:
                fence = tok
            elif tok >= fence and not m.group(2):
                fence = None
            out_lines.append(line)
            continue
        if fence is not None or nl.lstrip().startswith("|"):
            out_lines.append(line)
            continue
        new, kind = process_line(nl)
        out_lines.append(new + ("\n" if line.endswith("\n") else ""))
    open(p, "w", encoding="utf-8").write(head + "".join(out_lines))

print(f"文件 {len(FILES)} | 引号替换 {stat['quote_pairs']} | 奇数跳过行 {stat['quote_skip_lines']} | "
      f"弯引号 {stat['curly']} | 标签破折号 {stat['dash_label']} 行")
open(OUT, "w", encoding="utf-8").write(
    "# Phase 4 机械层报告\n\n"
    f"- 文件: {len(FILES)}\n- ASCII 引号替换: {stat['quote_pairs']}\n"
    f"- 奇数跳过行: {stat['quote_skip_lines']}\n- 弯引号替换: {stat['curly']}\n"
    f"- `**词**——`→冒号: {stat['dash_label']} 行\n\n## 奇数跳过行（交润色 agent 人工确认）\n\n"
    + "\n".join(f"- `{s}`" for s in skip_log) + "\n")
print("->", OUT)

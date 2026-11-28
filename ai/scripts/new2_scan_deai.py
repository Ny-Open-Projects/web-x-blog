#!/usr/bin/env python3
"""Phase 4 第 0 步诊断扫描：331 篇 AI 味残留量化（破折号/弯引号/ASCII 引号/自我指涉/整句加粗/AI 短语）。

口径：排除代码围栏内、表格行、行内代码段。输出 ai/memory/new2-baseline/scan-phase4.md
"""
import glob
import os
import re

WORK = "/Users/Wang/Code/github/web-x-blog/work/target"
OUT = "/Users/Wang/Code/github/web-x-blog/ai/memory/new2-baseline/scan-phase4.md"


def prose_lines(body):
    """按围栏状态机给出 (行文本, 是否代码内, 是否表格行) 列表。"""
    out, fence = [], None
    for line in body.splitlines():
        m = re.match(r"^(`{3,})\s*(\S*)", line)
        if m:
            tok = len(m.group(1))
            if fence is None:
                fence = tok
                out.append((line, True, False))
                continue
            if tok >= fence and not m.group(2):
                fence = None
            out.append((line, True, False))
            continue
        out.append((line, fence is not None, line.lstrip().startswith("|")))
    return out


def strip_inline(s):
    return re.sub(r"`[^`]*`", "", s)


counts = {}
hit_files = {}
FILES = sorted(glob.glob(os.path.join(WORK, "mksz*/[0-9]*-*.md")))
for p in FILES:
    cid = p.split("/")[-2]
    raw = open(p, encoding="utf-8").read()
    body = re.sub(r"^---\n.*?\n---\n", "", raw, flags=re.S)
    for line, in_code, is_table in prose_lines(body):
        if in_code or is_table:
            continue
        s = strip_inline(line)
        for pat, name in [
            (r"——", "双破折号"),
            (r"[“”]", "弯引号"),
            (r"[‘’]", "弯单引号"),
            (r"(?<![\\`])\"(?![`])", 'ASCII直引号'),
            (r"本文(?!件)|本篇(?!件)|这篇文章", "自我指涉"),
            (r"值得注意|换句话说|综上所述", "AI短语"),
            (r"^\*\*[^*]+\*\*[:：]?\s*$", "整句加粗"),
        ]:
            n = len(re.findall(pat, s))
            if n:
                key = (cid, name)
                counts[key] = counts.get(key, 0) + n
                hit_files.setdefault(key, set()).add(os.path.basename(p))

report = ["# Phase 4 诊断扫描（331 篇，排除代码/表格/行内代码）", "",
          "| 课程 | 维度 | 命中 | 文件数 |", "|---|---|---|---|"]
for (cid, name), n in sorted(counts.items()):
    report.append(f"| {cid} | {name} | {n} | {len(hit_files[(cid, name)])} |")
open(OUT, "w", encoding="utf-8").write("\n".join(report) + "\n")
for (cid, name), n in sorted(counts.items()):
    print(f"{cid:9s} {name:8s} {n:5d}  ({len(hit_files[(cid, name)])} files)")
print("\n->", OUT)

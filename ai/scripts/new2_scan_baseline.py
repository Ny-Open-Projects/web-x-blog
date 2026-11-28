#!/usr/bin/env python3
"""Phase 0 盘点：桌面包 5 门课 sha256 清单 + 缺口清单 + 状态对账。

只读操作。输出:
  ai/memory/new2-baseline/sha256-<课程id>.txt
  ai/memory/new2-baseline/gaps-<课程id>.txt   (未完成课时，含章节/标题)
  ai/memory/new2-baseline/summary.txt         (总览)
"""
import hashlib
import json
import os
import sys

PKG = "/Users/Wang/Desktop/new2/ai课程"
OUT = "/Users/Wang/Code/github/web-x-blog/ai/memory/new2-baseline"
COURSES = ["mksz1009", "mksz737", "mksz920", "mksz948", "mksz952"]

os.makedirs(OUT, exist_ok=True)
summary_lines = []

for cid in COURSES:
    tdir = os.path.join(PKG, cid, "target")
    state_path = os.path.join(PKG, "progress", f"_state_{cid}.json")
    state = json.load(open(state_path, encoding="utf-8"))
    lessons = {l["handle"]: l for l in state["lessons"]}
    total = state["total"]

    # 实盘文件
    files = sorted(f for f in os.listdir(tdir) if f.endswith(".md"))
    sha_lines, done_files = [], set()
    for f in files:
        h = hashlib.sha256(open(os.path.join(tdir, f), "rb").read()).hexdigest()
        sha_lines.append(f"{h}  {f}")
        # 文件名以 课时号- 开头 → 记 done
        for hh in lessons:
            if f.startswith(hh + "-"):
                done_files.add(hh)
                break
    with open(os.path.join(OUT, f"sha256-{cid}.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(sha_lines) + "\n")

    # 缺口 = 状态里未 done 的课时（done 以文件实盘为准）
    gaps = []
    for hh, l in lessons.items():
        if hh not in done_files:
            gaps.append(f"{hh}\t{l.get('chapter','')}\t{l.get('title','')}")
    gaps.sort(key=lambda s: [int(x) if x.isdigit() else x for x in s.split("-")[:2]])
    with open(os.path.join(OUT, f"gaps-{cid}.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(gaps) + ("\n" if gaps else ""))

    # 课时号无前缀匹配的孤儿文件（文件名对不上状态表 → 需人工看）
    orphans = [f for f in files if not any(f.startswith(hh + "-") for hh in lessons)]
    line = (f"{cid}: 总课时 {total} / 状态 lessons {len(lessons)} / 实盘文件 {len(files)}"
            f" / 文件可映射 done {len(done_files)} / 缺口 {len(gaps)} / 孤儿 {len(orphans)}")
    print(line)
    summary_lines.append(line)
    if orphans:
        print(f"  孤儿文件: {orphans[:5]}{'...' if len(orphans) > 5 else ''}")
        summary_lines.append(f"  {cid} 孤儿文件: {orphans}")

with open(os.path.join(OUT, "summary.txt"), "w", encoding="utf-8") as fh:
    fh.write("\n".join(summary_lines) + "\n")
print("\nOK ->", OUT)

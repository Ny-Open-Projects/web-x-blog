# -*- coding: utf-8 -*-
"""Deep dive: RAG_erag-master project tree + graph_final dir listing."""
import os

CODE_PROJECT = u"X:\\学习\\AI\\done\\1\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\code\\unzip-target\\RAG_erag-master"
GF = u"X:\\学习\\AI\\done\\1-resource\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\graph_final"
OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz920_tree2.txt"

lines = []

lines.append("=== RAG_erag-master (all files) ===")
for dirpath, dirnames, filenames in os.walk(CODE_PROJECT):
    dirnames[:] = [d for d in dirnames if d not in (".git", "__pycache__")]
    rel = os.path.relpath(dirpath, CODE_PROJECT)
    for f in filenames:
        full = os.path.join(dirpath, f)
        try:
            size = os.path.getsize(full)
        except OSError:
            size = -1
        lines.append("%7d  %s" % (size, os.path.join(rel, f)))

lines.append("")
lines.append("=== graph_final (top level) ===")
for name in sorted(os.listdir(GF)):
    full = os.path.join(GF, name)
    if os.path.isdir(full):
        lines.append("D " + name)
    else:
        lines.append("F %7d  %s" % (os.path.getsize(full), name))

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("written", OUT, len(lines), "lines")

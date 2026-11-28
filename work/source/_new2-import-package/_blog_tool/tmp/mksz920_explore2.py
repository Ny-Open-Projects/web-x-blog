# -*- coding: utf-8 -*-
"""Explore mksz920 resource tree and code tree, write result to UTF-8 file."""
import os

RES = u"X:\\学习\\AI\\done\\1-resource\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用"
CODE = u"X:\\学习\\AI\\done\\1\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\code"
OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz920_tree.txt"

lines = []

def tree(root, maxdepth, maxentries=40):
    base_depth = root.rstrip("\\").count("\\")
    for dirpath, dirnames, filenames in os.walk(root):
        depth = dirpath.rstrip("\\").count("\\") - base_depth
        if depth > maxdepth:
            dirnames[:] = []
            continue
        rel = os.path.relpath(dirpath, root)
        lines.append("D " + (rel if rel != "." else "."))
        if depth == maxdepth:
            for f in filenames[:maxentries]:
                lines.append("F " + os.path.join(rel, f))
            if len(filenames) > maxentries:
                lines.append("N ... %d more files" % (len(filenames) - maxentries))
            dirnames[:] = []

lines.append("=== RESOURCE ROOT (depth<=2) ===")
tree(RES, 2)
lines.append("")
lines.append("=== CODE ROOT (depth<=3) ===")
tree(CODE, 3)

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("written", OUT, len(lines), "lines")

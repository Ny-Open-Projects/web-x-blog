# -*- coding: utf-8 -*-
"""Explore mksz920 resource tree and code tree, print structure."""
import io
import os
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

RES = u"X:\\学习\\AI\\done\\1-resource\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用"
CODE = u"X:\\学习\\AI\\done\\1\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\code"

def tree(root, maxdepth, maxentries=60):
    out = []
    base_depth = root.rstrip("\\").count("\\")
    for dirpath, dirnames, filenames in os.walk(root):
        depth = dirpath.rstrip("\\").count("\\") - base_depth
        if depth > maxdepth:
            dirnames[:] = []
            continue
        rel = os.path.relpath(dirpath, root)
        out.append(("D", rel if rel != "." else "."))
        if depth == maxdepth:
            for f in filenames[:maxentries]:
                out.append(("F", os.path.join(rel, f)))
            if len(filenames) > maxentries:
                out.append(("N", "... %d more files" % (len(filenames) - maxentries)))
            dirnames[:] = []
    return out

print("=== RESOURCE ROOT (depth<=2) ===")
for kind, p in tree(RES, 2):
    print(kind, p)

print()
print("=== CODE ROOT (depth<=3) ===")
for kind, p in tree(CODE, 3):
    print(kind, p)

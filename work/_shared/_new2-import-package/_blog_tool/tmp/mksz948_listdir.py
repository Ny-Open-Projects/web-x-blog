# -*- coding: utf-8 -*-
"""List directories with Chinese paths; write UTF-8 report for Read tool."""
import os, sys, io

SRC = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code"
TMP = u"D:\\ai\\video2text\\_blog_tool\\tmp"
OUT = os.path.join(TMP, "mksz948_listdir_out.txt")

lines = []

def walk(root, depth, maxdepth):
    try:
        entries = sorted(os.listdir(root))
    except Exception as e:
        lines.append(u"[ERR] %s : %r" % (root, e))
        return
    for name in entries:
        full = os.path.join(root, name)
        isdir = os.path.isdir(full)
        lines.append(u"%s%s" % ("  " * depth, name + (u"/" if isdir else "")))
        if isdir and depth < maxdepth:
            # skip heavy dirs
            if name.lower() in ("target", "node_modules", ".git", ".idea"):
                continue
            walk(full, depth + 1, maxdepth)

lines.append(u"=== TMP DIR ===")
walk(TMP, 0, 1)
lines.append(u"")
lines.append(u"=== SRC CODE ROOT (depth 4) ===")
walk(SRC, 0, 4)

with io.open(OUT, "w", encoding="utf-8") as f:
    f.write(u"\n".join(lines))
print("OK wrote", OUT.encode("ascii", "backslashreplace").decode("ascii"))

# -*- coding: utf-8 -*-
import os, sys, io, shutil
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code"
OUTD = r"D:\ai\video2text\_blog_tool\tmp\mksz948-104-enums"
if not os.path.isdir(OUTD):
    os.makedirs(OUTD)

found = []
for dirpath, dirnames, filenames in os.walk(ROOT):
    for fn in filenames:
        if fn.endswith("Enum.java"):
            src = os.path.join(dirpath, fn)
            dst = os.path.join(OUTD, fn)
            shutil.copyfile(src, dst)
            found.append(fn)

print("copied:", found)
for fn in found:
    print("=====", fn, "=====")
    with io.open(os.path.join(OUTD, fn), "r", encoding="utf-8", errors="replace") as f:
        print(f.read())

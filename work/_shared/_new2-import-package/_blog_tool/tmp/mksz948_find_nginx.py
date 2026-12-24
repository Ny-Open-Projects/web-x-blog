# -*- coding: utf-8 -*-
import os, sys, io, shutil
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code"
OUTD = r"D:\ai\video2text\_blog_tool\tmp\mksz948-1110-nginx"
if not os.path.isdir(OUTD):
    os.makedirs(OUTD)

for dirpath, dirnames, filenames in os.walk(ROOT):
    for fn in filenames:
        low = fn.lower()
        if low.endswith((".conf",)) or "nginx" in low:
            src = os.path.join(dirpath, fn)
            dst = os.path.join(OUTD, fn)
            try:
                shutil.copyfile(src, dst)
                print("COPIED:", src.replace(ROOT, "REPO"), "->", fn)
            except Exception as e:
                print("ERR:", e)
print("done")

# -*- coding: utf-8 -*-
import os, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code"

hits = []
for dirpath, dirnames, filenames in os.walk(ROOT):
    for fn in filenames:
        if fn.endswith((".java", ".yml", ".xml", ".yaml")):
            low = fn.lower()
            if ("product" in low) or ("tool" in low and fn.endswith(".java")):
                hits.append(os.path.join(dirpath, fn))

for h in hits:
    print("HIT:", h.replace(ROOT, "REPO"))
print("total:", len(hits))

# -*- coding: utf-8 -*-
import os, io, sys

root = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code"
out = io.open(u"D:\\ai\\video2text\\_blog_tool\\tmp\\find_aspect_53.out.txt", "w", encoding="utf-8")

hits = []
for dirpath, dirnames, filenames in os.walk(root):
    for fn in filenames:
        low = fn.lower()
        if ("aspect" in low) or ("chatservice" in low) or ("pom.xml" == low) or ("application" in low and low.endswith((".java", ".yml"))):
            hits.append(os.path.join(dirpath, fn))

out.write(u"TOTAL HITS: %d\n" % len(hits))
for h in hits:
    out.write(h + u"\n")
out.close()
print("done")

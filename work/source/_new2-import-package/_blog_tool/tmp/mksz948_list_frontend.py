# -*- coding: utf-8 -*-
import os, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

FE = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code\\unzip-target\\springai-mcp-rag-dev\\spring-ai-frontend"

print("EXISTS:", os.path.isdir(FE))
for dirpath, dirnames, filenames in os.walk(FE):
    rel = os.path.relpath(dirpath, FE)
    depth = 0 if rel == "." else rel.count(os.sep) + 1
    if depth > 2:
        dirnames[:] = []
        continue
    for f in filenames:
        print(os.path.join(rel, f).replace(".\\", ""))

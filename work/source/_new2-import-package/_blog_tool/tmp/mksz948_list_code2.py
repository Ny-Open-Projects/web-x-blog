# -*- coding: utf-8 -*-
import os, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code\\unzip-target\\springai-mcp-rag-dev\\SpringAI-MCP-RAG-Dev"

for sub in [u"mcp-client", u"mcp-server", u"课程文件"]:
    base = os.path.join(ROOT, sub)
    print("=" * 10, sub)
    for dirpath, dirnames, filenames in os.walk(base):
        rel = os.path.relpath(dirpath, base)
        if rel.count(os.sep) > 4:
            dirnames[:] = []
            continue
        for f in filenames:
            print(os.path.join(rel, f))

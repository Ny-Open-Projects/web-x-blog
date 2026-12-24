# -*- coding: utf-8 -*-
import os, sys, io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

BASE = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code\\unzip-target\\springai-mcp-rag-dev\\SpringAI-MCP-RAG-Dev\\mcp-server"

for root, dirs, files in os.walk(BASE):
    dirs[:] = [d for d in dirs if d not in ('target', '.git', '.idea')]
    for f in files:
        print(os.path.join(root, f).replace(BASE, ""))

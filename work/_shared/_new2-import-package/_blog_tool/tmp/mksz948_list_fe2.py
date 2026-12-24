# -*- coding: utf-8 -*-
import os, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
FE = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code\\unzip-target\\springai-mcp-rag-dev\\spring-ai-frontend"
print(sorted(os.listdir(FE)))
pages = os.path.join(FE, u"pages")
if os.path.isdir(pages):
    print("pages:", sorted(os.listdir(pages))[:20])

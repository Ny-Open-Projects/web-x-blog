# -*- coding: utf-8 -*-
import os, sys, io, shutil
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code\\unzip-target\\springai-mcp-rag-dev\\SpringAI-MCP-RAG-Dev\\mcp-server\\src\\main\\resources\\application.yml"
OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz948-116-mcpserver-yml.txt"
shutil.copyfile(ROOT, OUT)
with io.open(OUT, "r", encoding="utf-8") as f:
    print(f.read())

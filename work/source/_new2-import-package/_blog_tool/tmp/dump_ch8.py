# -*- coding: utf-8 -*-
import os, sys, io, fnmatch

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

BASE = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code\\unzip-target\\springai-mcp-rag-dev\\SpringAI-MCP-RAG-Dev"
CLIENT = BASE + u"\\mcp-client\\src\\main\\java\\com\\itzixi"

print("==== java files under com/itzixi ====")
for root, dirs, files in os.walk(CLIENT):
    for f in files:
        print(os.path.join(root, f).replace(CLIENT, ""))

print()
print("==== doc 7-3 ====")
doc = BASE + u"\\课程文件\\07. 第七章\\7-3 在项目中集成SearXNG.md"
try:
    with open(doc, 'r', encoding='utf-8') as fh:
        print(fh.read())
except Exception as e:
    print("ERR", e)

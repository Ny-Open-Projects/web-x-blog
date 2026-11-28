# -*- coding: utf-8 -*-
import sys, io, os

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

TARGET = u"X:\\学习\\AI\\done\\1-resource\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\target"
OLD = os.path.join(TARGET, u"9-7-SpringAI集成stdio与SSE双通道MCP：工具发现不等于工具可用.md")

if os.path.isfile(OLD):
    os.remove(OLD)
    print("removed:", os.path.basename(OLD))
else:
    print("old file not found")

print("--- remaining 9-7 files ---")
for fn in sorted(os.listdir(TARGET)):
    if fn.startswith('9-7'):
        print("  ", fn)

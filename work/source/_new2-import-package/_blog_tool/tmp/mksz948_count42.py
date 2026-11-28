# -*- coding: utf-8 -*-
import re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
P = u"X:\\学习\\AI\\done\\1-resource\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\target\\4-2-Maven搭建SpringBoot3骨架：父工程、mcp-client模块与第一个接口.md"
text = open(P, encoding='utf-8').read()
cjk = re.findall(r'[\u4e00-\u9fff]', text)
print("cjk count:", len(cjk))

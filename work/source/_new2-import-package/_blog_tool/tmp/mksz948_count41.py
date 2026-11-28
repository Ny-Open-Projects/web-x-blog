# -*- coding: utf-8 -*-
import re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
import os
BASE = u"X:\\学习\\AI\\done\\1-resource\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\target"
for name in sorted(os.listdir(BASE)):
    if not name.endswith(".md"):
        continue
    text = open(os.path.join(BASE, name), encoding='utf-8').read()
    print(len(re.findall(r'[\u4e00-\u9fff]', text)), name)

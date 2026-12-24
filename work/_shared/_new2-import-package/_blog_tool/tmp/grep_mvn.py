# -*- coding: utf-8 -*-
import os, sys, io, re, glob

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

TARGET = u"X:\\学习\\AI\\done\\1-resource\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\target"

hits = []
for p in glob.glob(TARGET + u"\\*.md"):
    with open(p, 'r', encoding='utf-8') as fh:
        txt = fh.read()
    if 'mvn package' in txt or 'maven:3.9' in txt:
        hits.append(p)

print("files with mvn build:", len(hits))
for p in hits[:5]:
    print("===", os.path.basename(p))
    with open(p, 'r', encoding='utf-8') as fh:
        txt = fh.read()
    idx = txt.find('maven:3.9')
    if idx < 0:
        idx = txt.find('mvn package')
    print(txt[max(0, idx-400): idx+800])
    print('---')

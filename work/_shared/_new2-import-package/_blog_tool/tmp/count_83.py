# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

BASE = u"X:\\学习\\AI\\done\\1-resource\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\target\\"

import os
for fn in sorted(os.listdir(BASE)):
    if fn.endswith('.md'):
        with open(BASE + fn, 'r', encoding='utf-8') as fh:
            txt = fh.read()
        cjk = len(re.findall(u'[\u4e00-\u9fff]', txt))
        mermaid = txt.count('```mermaid')
        blocks = len(re.findall(r'^```', txt, flags=re.M)) // 2
        print(fn, "CJK:", cjk, "mermaid:", mermaid, "code_blocks:", blocks)

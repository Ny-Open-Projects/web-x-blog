# -*- coding: utf-8 -*-
"""Count CJK chars for a lesson article in mksz948 target dir. argv[1]=lesson_no like 10-2"""
import os, sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

TARGET = u"X:\\学习\\AI\\done\\1-resource\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\target"
prefix = sys.argv[1]

for fn in sorted(os.listdir(TARGET)):
    if fn.startswith(prefix + "-") and fn.endswith(".md"):
        p = os.path.join(TARGET, fn)
        with io.open(p, "r", encoding="utf-8") as f:
            text = f.read()
        cjk = re.findall(u"[\u4e00-\u9fff]", text)
        mermaid = text.count(u"```mermaid")
        # count fenced code blocks
        blocks = re.findall(u"```(?!mermaid)([a-zA-Z]*)\n", text)
        print(u"%s | CJK=%d | mermaid=%d | code_blocks=%d" % (fn, len(cjk), mermaid, len(blocks)))

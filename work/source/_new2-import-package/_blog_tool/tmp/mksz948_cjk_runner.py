# -*- coding: utf-8 -*-
"""Count CJK for the three lesson articles; also list target dir names."""
import io, re, os, sys

BASE = u"X:\\学习\\AI\\done\\1-resource\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\target"
FILES = [
    u"9-7-SpringAI集成stdio与SSE双通道MCP：工具发现不等于工具可用.md",
    u"9-8-SpringAI开发第一个MCP工具：一个@Tool注解把Java方法交给大模型.md",
    u"9-9-MCP工具自动编排：大模型自己决定调用谁、调几次.md",
]

try:
    entries = os.listdir(BASE)
except Exception as e:
    print("[LIST-ERR] %r" % e)
    entries = []

def asciify(s):
    return s.encode("unicode_escape").decode("ascii")

for e in entries:
    if e.startswith(u"9-7") or e.startswith(u"9-8") or e.startswith(u"9-9"):
        print("DIR-ENTRY: %s" % asciify(e))

for name in FILES:
    p = os.path.join(BASE, name)
    print("EXISTS %s -> %s" % (asciify(name[:12]), os.path.exists(p)))
    if not os.path.exists(p):
        continue
    with io.open(p, "r", encoding="utf-8") as f:
        text = f.read()
    cjk = len(re.findall(u"[\u4e00-\u9fff]", text))
    mermaid = text.count(u"```mermaid")
    codeblocks = 0
    in_code = False
    for line in text.split(u"\n"):
        if line.startswith(u"```") and in_code is False:
            in_code = True
            if not line.startswith(u"```mermaid"):
                codeblocks += 1
        elif line.startswith(u"```") and in_code:
            in_code = False
    tag = asciify(name[:4])
    print("%s CJK=%d MERMAID=%d CODE=%d" % (tag, cjk, mermaid, codeblocks))

# -*- coding: utf-8 -*-
"""Count CJK chars in all target md files of mksz920."""
import io
import os
import re

TARGET = u"X:\\学习\\AI\\done\\1-resource\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\target"
OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz920_cjk_report.txt"

rows = []
for name in sorted(os.listdir(TARGET)):
    if not name.endswith(".md"):
        continue
    text = io.open(os.path.join(TARGET, name), encoding="utf-8").read()
    cjk = len(re.findall(u"[\u4e00-\u9fff]", text))
    mer = text.count("```mermaid")
    code = text.count("```") - mer * 2  # rough non-mermaid fence count
    rows.append("%5d cjk  %2d mermaid  %s" % (cjk, mer, name))

io.open(OUT, "w", encoding="utf-8").write("\n".join(rows))
print("done", len(rows))

# -*- coding: utf-8 -*-
"""Print lines around 0.540 in the 2-1 article."""
import io

ART = u"X:\\学习\\AI\\done\\1-resource\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\target\\2-1-学RAG之前先弄清这五个问题.md"
OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz920_check21.txt"

lines = io.open(ART, encoding="utf-8").read().split("\n")
hits = [i for i, l in enumerate(lines) if "0.540" in l]
out = []
for i in hits:
    for j in range(max(0, i - 3), min(len(lines), i + 5)):
        out.append("%4d %s" % (j + 1, lines[j]))
    out.append("-----")

io.open(OUT, "w", encoding="utf-8").write("\n".join(out) if out else "no hit")
print("done, hits:", len(hits))

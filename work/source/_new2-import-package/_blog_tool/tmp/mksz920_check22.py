# -*- coding: utf-8 -*-
"""List target dir files of mksz920."""
import io
import os

TARGET = u"X:\\学习\\AI\\done\\1-resource\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\target"
OUT = r"D:\ai\video2text\_blog_tool\tmp\mksz920_target_list.txt"

rows = []
for name in sorted(os.listdir(TARGET)):
    full = os.path.join(TARGET, name)
    size = os.path.getsize(full) if os.path.isfile(full) else -1
    rows.append("%8d  %s" % (size, name))

io.open(OUT, "w", encoding="utf-8").write("\n".join(rows))
print("files:", len(rows))

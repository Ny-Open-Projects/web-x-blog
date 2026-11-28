# -*- coding: ascii -*-
import os

TARGET = ("X:/" + "\u5b66\u4e60" + "/AI/done/1-resource/mksz952-Java"
          + "\u5927\u6a21\u578b\u5de5\u7a0b\u80fd\u529b\u5fc5\u4fee\u8bfe\uff0c"
          + "LangChain4j" + "\u5165\u95e8\u5230\u5b9e\u8df5" + "/target")

OUT = "D:/ai/video2text/_blog_tool/tmp/mksz952_wordcount.txt"

lines = []
if not os.path.isdir(TARGET):
    lines.append("MISSING TARGET: " + repr(TARGET))
for fn in sorted(os.listdir(TARGET)):
    p = os.path.join(TARGET, fn)
    if not os.path.isfile(p) or not fn.endswith(".md"):
        continue
    with open(p, "r", encoding="utf-8") as f:
        text = f.read()
    han = sum(1 for ch in text if "\u4e00" <= ch <= "\u9fff")
    lines.append("%s | hanzi=%d | total_chars=%d" % (fn, han, len(text)))

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("OK")

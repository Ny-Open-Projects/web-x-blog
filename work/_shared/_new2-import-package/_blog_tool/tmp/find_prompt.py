# -*- coding: utf-8 -*-
import io, sys

path = r"X:\学习\AI\done\1\mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]\code\unzip-target\00 其他资料\提示词工程-笔记.md"
keywords = [u"百晓生", u"百晓", u"费曼", u"五年级", u"黑天鹅"]

with io.open(path, "r", encoding="utf-8", errors="replace") as f:
    lines = f.readlines()

hits = {}
for i, ln in enumerate(lines):
    for kw in keywords:
        if kw in ln:
            hits.setdefault(kw, []).append(i + 1)

for kw in keywords:
    print("KW %s -> lines %s" % (kw.encode("ascii", "replace").decode(), hits.get(kw, [])))
print("TOTAL LINES", len(lines))

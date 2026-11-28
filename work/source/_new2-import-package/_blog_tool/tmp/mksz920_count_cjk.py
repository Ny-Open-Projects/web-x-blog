# -*- coding: utf-8 -*-
"""Count CJK chars in a blog article; path passed as argv[1] (unicode escaped)."""
import io
import re
import sys

p = sys.argv[1]
t = io.open(p, u"r", encoding=u"utf-8").read()
cjk = re.findall(u"[\u4e00-\u9fff]", t)
print(u"file:", p.split(u"/")[-1].split(u"\\")[-1])
print(u"cjk:", len(cjk))
print(u"mermaid blocks:", t.count(u"```mermaid"))

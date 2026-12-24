# -*- coding: utf-8 -*-
import sys, io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-87-app.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()

idx = txt.find(u'互联网搜索大师')
if idx >= 0:
    print("PROMPT FOUND at", idx)
    print(txt[idx-60: idx+900])
else:
    print("PROMPT NOT FOUND, log tail:")
    print(txt[-1500:])

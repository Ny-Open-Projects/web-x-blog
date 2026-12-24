# -*- coding: utf-8 -*-
import sys, io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-11-client.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()
print("total length:", len(txt))
idx = txt.find('2026-11-21T04:18')
print("04:18 found at:", idx)
if idx >= 0:
    print(txt[idx: idx+2500])
else:
    print(txt[-2500:])

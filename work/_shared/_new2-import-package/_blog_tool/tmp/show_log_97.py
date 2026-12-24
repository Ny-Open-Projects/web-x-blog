# -*- coding: utf-8 -*-
import sys, io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-97-app-b.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()
idx = txt.find('Exception')
if idx >= 0:
    print("FIRST EXCEPTION at", idx)
    print(txt[max(0, idx-800): idx+1500])
else:
    print("no Exception found; tail:")
    print(txt[-2000:])

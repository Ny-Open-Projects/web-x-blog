# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-1001-app.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()

idx = txt.find('Exception')
if idx >= 0:
    print(txt[max(0, idx-500): idx+800])
else:
    print("no exception; tail:")
    print(txt[-1500:])

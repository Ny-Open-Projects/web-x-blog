# -*- coding: utf-8 -*-
import sys, io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-11-client2.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()
idx = txt.find('ERROR')
if idx >= 0:
    print(txt[max(0, idx-600): idx+1400])
else:
    print("no ERROR; tail:")
    print(txt[-1800:])

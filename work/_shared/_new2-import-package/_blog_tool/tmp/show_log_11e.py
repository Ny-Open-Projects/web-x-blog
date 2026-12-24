# -*- coding: utf-8 -*-
import sys, io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-11-client2.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()
idx = txt.find('Error calling tool')
print("Error calling tool at:", idx)
if idx >= 0:
    print(txt[max(0, idx-900): idx+300])
else:
    idx = txt.find('threw exception')
    print("threw exception at:", idx)
    print(txt[max(0, idx-200): idx+900])

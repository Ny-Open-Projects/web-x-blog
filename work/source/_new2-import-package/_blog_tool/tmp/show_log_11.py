# -*- coding: utf-8 -*-
import sys, io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-11-client.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()
idx = txt.find('Exception')
if idx >= 0:
    print("FIRST EXCEPTION at", idx)
    print(txt[max(0, idx-500): idx+1200])
else:
    print("no Exception; tail:")
    print(txt[-1200:])

print("=== smtp mock log ===")
with open("D:/ai/video2text/_blog_tool/tmp/mksz948-11-smtp.log", 'r', encoding='utf-8') as fh:
    stxt = fh.read()
print(stxt[-2500:] if len(stxt) > 2500 else stxt)

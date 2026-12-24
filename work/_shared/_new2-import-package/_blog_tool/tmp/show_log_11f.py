# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-11-client2.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()

# find the topmost "Caused by" or the exception header line
for pat in (r'java\.lang\.[A-Za-z]+(?:Exception|Error)[^\n]*', r'IllegalStateException[^\n]*',
            r'Caused by:[^\n]*'):
    m = re.search(pat, txt)
    if m:
        print("PATTERN", pat, "-> at", m.start())
        print(txt[max(0, m.start()-700): m.start()+500])
        print("=====")
        break

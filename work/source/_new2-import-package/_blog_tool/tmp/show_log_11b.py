# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-11-client.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()

# all ERROR lines and exceptions after 04:18
blocks = []
for m in re.finditer(r'2026-11-21T04:1[89]:[0-9:.]+Z\s+(ERROR|WARN)[^\n]*', txt):
    blocks.append(txt[m.start(): m.start()+700])
print("found %d warn/error blocks after 04:18" % len(blocks))
for b in blocks[:3]:
    print(b)
    print('-----')

print("=== mock log tail ===")
with open("D:/ai/video2text/_blog_tool/tmp/mksz948-11-mock.log", 'r', encoding='utf-8') as fh:
    print(fh.read()[-1500:])

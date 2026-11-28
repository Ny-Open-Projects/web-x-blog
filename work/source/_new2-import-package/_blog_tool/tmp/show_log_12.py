# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-12-client.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()
print("=== client error summary ===")
for m in re.finditer(r'([0-9T:.Z-]+)\s+ERROR[^\n]*threw exception \[([^\]]{0,260})', txt):
    print("ERROR at", m.group(1))
    print("  msg:", m.group(2)[:250])
for m in re.finditer(r'text=([^\]]{0,220})\]\]', txt):
    print("  tool error text:", m.group(1)[:200])

print("=== smtp log ===")
with open("D:/ai/video2text/_blog_tool/tmp/mksz948-12-smtp.log", 'r', encoding='utf-8') as fh:
    print(fh.read()[-1200:])

print("=== mock log tail ===")
with open("D:/ai/video2text/_blog_tool/tmp/mksz948-12-mock.log", 'r', encoding='utf-8') as fh:
    print(fh.read()[-1200:])

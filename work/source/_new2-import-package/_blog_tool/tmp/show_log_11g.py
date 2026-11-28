# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/_blog_tool/tmp/mksz948-11-client-full.log"
with open(p, 'r', encoding='utf-8') as fh:
    txt = fh.read()

print("len:", len(txt))
# every dispatcherServlet ERROR line
for m in re.finditer(r'([0-9T:.Z-]+)\s+ERROR[^\n]*threw exception \[([^\]]{0,300})', txt):
    print("== ERROR at", m.group(1))
    print("   msg:", m.group(2)[:280])
# every 'Error calling tool'
for m in re.finditer(r'Error calling tool: \[TextContent\[[^\]]*\]?\]', txt):
    pass
for m in re.finditer(r'text=([^\]]{0,200})\]\]', txt):
    print("   tool error text:", m.group(1)[:180])
# caled by lines
for m in re.finditer(r'Caused by: ([^\n]{0,200})', txt):
    print("   Caused by:", m.group(1)[:180])

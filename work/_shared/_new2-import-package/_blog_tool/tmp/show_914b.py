# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

with open("D:/ai/video2text/_blog_tool/tmp/mksz948-14-mock.log", 'r', encoding='utf-8') as fh:
    mock = fh.read()
print("=== mock log (all) ===")
print(mock)

with open("D:/ai/video2text/_blog_tool/tmp/mksz948-14-server.log", 'r', encoding='utf-8') as fh:
    srv = fh.read()
print("=== server ERROR/MailConnect ===")
for m in re.finditer(r'(ERROR[^\n]{0,240}|MailConnectException[^\n]{0,200}|Couldn\'t connect[^\n]{0,160})', srv):
    print(m.group(0)[:240])

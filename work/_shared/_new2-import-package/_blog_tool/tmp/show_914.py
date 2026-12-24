# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

with open("D:/ai/video2text/_blog_tool/tmp/mksz948-14-smtp.log", 'r', encoding='utf-8') as fh:
    smtp = fh.read()
with open("D:/ai/video2text/_blog_tool/tmp/mksz948-14-server.log", 'r', encoding='utf-8') as fh:
    srv = fh.read()

print("=== conversation count:", smtp.count('DATA payload'), "===")
for m in re.finditer(r'C> MAIL FROM:[^\n]*\n((?:C>|D>|S>)[^\n]*\n)*', smtp):
    pass
# extract per-conversation Subject/Content-Type lines
subs = re.findall(r'D> Subject: ([^\n]*)', smtp)
ctypes = re.findall(r'D> Content-Type: ([^\n]*)', smtp)
print("Subjects:", subs)
print("Content-Types:", ctypes)

print("=== server tool logs ===")
for m in re.finditer(r'========== [^\n]*(getCurrentTime|sendMailMessage|write)[^\n]*', srv):
    print(m.group(0)[:160])
for m in re.finditer(r'参数 emailRequest：[^\n]{0,180}', srv):
    print("  ", re.sub(r'\s+', ' ', m.group(0))[:200])

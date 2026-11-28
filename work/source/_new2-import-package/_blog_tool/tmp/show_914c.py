# -*- coding: utf-8 -*-
import sys, io, re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

with open("D:/ai/video2text/_blog_tool/tmp/mksz948-14-smtp.log", 'r', encoding='utf-8') as fh:
    smtp = fh.read()
with open("D:/ai/video2text/_blog_tool/tmp/mksz948-14-server.log", 'r', encoding='utf-8') as fh:
    srv = fh.read()
with open("D:/ai/video2text/_blog_tool/tmp/mksz948-14-mock.log", 'r', encoding='utf-8') as fh:
    mock = fh.read()

print("=== conversations:", smtp.count('DATA payload'), "===")
print("Subjects:", re.findall(r'D> Subject: ([^\n]*)', smtp))
print("Content-Types:", re.findall(r'D> Content-Type: ([^\n]*)', smtp))
print("=== server sendMailMessage calls with contentType ===")
for m in re.finditer(r'参数 emailRequest：[^\n]*contentType=(\d)[^\n]*', srv):
    print("  contentType =", m.group(1))
print("=== mock flow ===")
print(re.sub(r'\n+', '\n', '\n'.join(l for l in mock.splitlines() if 'step' in l or 'got:' in l)))

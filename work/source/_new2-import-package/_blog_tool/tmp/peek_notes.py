# -*- coding: utf-8 -*-
import os, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
p = r'X:\学习\AI\done\1\mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]\code\unzip-target\00 其他资料\提示词工程-笔记.md'
print('SIZE: ' + str(os.path.getsize(p)))
with open(p, 'r', encoding='utf-8', errors='replace') as f:
    lines = f.readlines()
print('LINES: ' + str(len(lines)))
n = 0
for i, ln in enumerate(lines[:120]):
    sys.stdout.write(str(i+1) + ': ' + ln)

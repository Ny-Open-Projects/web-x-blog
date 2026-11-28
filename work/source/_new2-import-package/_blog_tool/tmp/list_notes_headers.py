# -*- coding: utf-8 -*-
import io, sys, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
p = r'X:\学习\AI\done\1\mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]\code\unzip-target\00 其他资料\提示词工程-笔记.md'
with open(p, 'r', encoding='utf-8', errors='replace') as f:
    for i, ln in enumerate(f, 1):
        if ln.startswith('#'):
            print(str(i) + ': ' + ln.rstrip())

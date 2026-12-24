# -*- coding: utf-8 -*-
import os, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
root = r'X:\学习\AI\done\1\mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]\code\unzip-target\00 其他资料'
for dirpath, dirnames, filenames in os.walk(root):
    for f in filenames:
        low = f.lower()
        if ('llm' in low) or ('model' in low) or ('hardware' in low) or ('hardware' in low) or ('plus' in low) or ('chatgpt' in low):
            print(os.path.join(dirpath, f))

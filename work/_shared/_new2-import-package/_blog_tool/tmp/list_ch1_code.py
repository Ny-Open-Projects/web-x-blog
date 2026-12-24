# -*- coding: utf-8 -*-
import os, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
root = r'X:\学习\AI\done\1\mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]\code'
if not os.path.isdir(root):
    print('NO CODE ROOT: ' + root)
else:
    for dirpath, dirnames, filenames in os.walk(root):
        depth = dirpath[len(root):].count(os.sep)
        if depth <= 2:
            print('DIR: ' + dirpath)
        if depth <= 2:
            for f in filenames:
                print('  FILE: ' + os.path.join(dirpath, f))

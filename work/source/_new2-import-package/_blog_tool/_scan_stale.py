# -*- coding: utf-8 -*-
import os, io
base = r'D:\ai\video2text\output\ai课程'
stale_markers = [r'D:\ai\video2text\_blog_tool', r'D:\ai\video2text\output\progress', r'D:\ai\video2text\output\mksz', r'D:\ai\video2text\output\_progress']
for root, dirs, files in os.walk(base):
    for fn in files:
        if not fn.endswith(('.py', '.md', '.json', '.html')):
            continue
        p = os.path.join(root, fn)
        try:
            with io.open(p, encoding='utf-8') as f:
                t = f.read()
        except Exception:
            continue
        hits = []
        for m in stale_markers:
            if m in t:
                hits.append(m)
        if hits:
            print('STALE', os.path.relpath(p, base), hits)
print('scan complete')
# absolute self-check: which external paths the pipeline still needs
with io.open(os.path.join(base, '_blog_tool', 'blog_cli.py'), encoding='utf-8') as f:
    t = f.read()
print('BASE_RESOURCE ok:', r'X:\学习\AI\done\1-resource' in t)
print('SRC ok:', r'X:\学习\AI\done\1' in t)
print('OUT_DIR -> ai课程:', r"output\ai课程" in t)

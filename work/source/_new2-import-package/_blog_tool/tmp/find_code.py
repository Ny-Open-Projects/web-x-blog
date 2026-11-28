# -*- coding: utf-8 -*-
"""Find notebook/code files under the course code dir and list target dir."""
import os, sys

CODE = u"X:\\学习\\AI\\done\\1\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\code"
RES = u"X:\\学习\\AI\\done\\1-resource\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用"

mode = sys.argv[1] if len(sys.argv) > 1 else 'code'

if mode == 'code':
    hits = []
    for dirpath, dirnames, filenames in os.walk(CODE):
        for f in filenames:
            if f.lower().endswith(('.ipynb', '.py', '.md')):
                p = os.path.join(dirpath, f)
                hits.append((p, os.path.getsize(p)))
    for p, s in sorted(hits)[:80]:
        print(s, p)
    print('total hits:', len(hits))
    # print dirs too
    dirs = set()
    for dirpath, dirnames, filenames in os.walk(CODE):
        dirs.add(dirpath)
    for d in sorted(dirs)[:40]:
        print('[D]', d)
elif mode == 'target':
    td = os.path.join(RES, 'target')
    for f in sorted(os.listdir(td)):
        print(f)
elif mode == 'res':
    for f in sorted(os.listdir(RES)):
        print('[R]', f)

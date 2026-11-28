# -*- coding: utf-8 -*-
"""List directory tree for a course repo path (ASCII-safe wrapper)."""
import sys, os

ROOT = u"X:\\学习\\AI\\done\\1\\mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用\\code\\unzip-target\\RAG_erag-master"

def walk(base, max_depth=3):
    for dirpath, dirnames, filenames in os.walk(base):
        rel = os.path.relpath(dirpath, base)
        depth = 0 if rel == '.' else rel.count(os.sep) + 1
        if depth > max_depth:
            dirnames[:] = []
            continue
        indent = '  ' * depth
        if depth == 0:
            print(base)
        else:
            print(indent + '[D] ' + os.path.basename(dirpath))
        if depth >= max_depth:
            for f in filenames[:20]:
                print(indent + '  ' + f)
            if len(filenames) > 20:
                print(indent + '  ... (%d files)' % len(filenames))
            dirnames[:] = []

if __name__ == '__main__':
    sub = sys.argv[1] if len(sys.argv) > 1 else ''
    base = os.path.join(ROOT, sub) if sub else ROOT
    max_depth = int(sys.argv[2]) if len(sys.argv) > 2 else 3
    if not os.path.isdir(base):
        print('NOT A DIR: ' + base)
        sys.exit(1)
    walk(base, max_depth)

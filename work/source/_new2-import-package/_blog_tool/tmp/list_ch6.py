# -*- coding: utf-8 -*-
import os, sys, json

roots = [
    r"X:\学习\AI\done\1\mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]\code",
]

out = []
for root in roots:
    if not os.path.isdir(root):
        out.append("MISSING ROOT: " + root)
        continue
    for dirpath, dirnames, filenames in os.walk(root):
        rel = os.path.relpath(dirpath, root)
        depth = 0 if rel == "." else rel.count(os.sep) + 1
        if depth > 3:
            dirnames[:] = []
            continue
        out.append("DIR: " + rel)
        for f in sorted(filenames):
            full = os.path.join(dirpath, f)
            size = os.path.getsize(full)
            out.append("  FILE: %s (%d bytes)" % (f, size))

print("\n".join(out))

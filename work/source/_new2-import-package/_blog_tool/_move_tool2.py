# -*- coding: utf-8 -*-
"""Move _blog_tool per-item, skipping Unix-only artifacts (sockets/symlinks)."""
import os, shutil

OLD = r'D:\ai\video2text\_blog_tool'
NEW = r'D:\ai\video2text\output\ai课程\_blog_tool'
os.makedirs(NEW, exist_ok=True)
moved = failed = 0
for root, dirs, files in os.walk(OLD):
    rel = os.path.relpath(root, OLD)
    dst_root = os.path.join(NEW, rel)
    os.makedirs(dst_root, exist_ok=True)
    for d in list(dirs):
        if d in ('node_modules', '.bin'):
            dirs.remove(d)  # skip symlink-heavy dirs; recreate via npm later if needed
    for f in files:
        src = os.path.join(root, f)
        dst = os.path.join(dst_root, f)
        try:
            if os.path.exists(dst):
                os.remove(src)
            else:
                shutil.move(src, dst)
            moved += 1
        except OSError as e:
            failed += 1
            print('SKIP:', os.path.relpath(src, OLD).encode('unicode_escape').decode()[:70], e.errno)
print('moved files:', moved, '| skipped:', failed)
# clean now-empty dirs in OLD
for root, dirs, files in os.walk(OLD, topdown=False):
    if not dirs and not files:
        try:
            os.rmdir(root)
        except OSError:
            pass
leftover = sum(len(f) for _, _, f in os.walk(OLD))
print('leftover files in old _blog_tool:', leftover)

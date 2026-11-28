# -*- coding: utf-8 -*-
"""Compare source (D:) and target (X:\new) handoff trees; list missing/extra/size-mismatch files."""
import os

SRC = r'D:\ai\video2text\output\ai课程'
DST = r'X:\new\ai课程'

def snapshot(root):
    snap = {}
    for r, dirs, files in os.walk(root):
        for f in files:
            p = os.path.join(r, f)
            rel = os.path.relpath(p, root)
            try:
                st = os.stat(p)
                snap[rel.lower()] = (st.st_size, p)
            except OSError as e:
                snap[rel.lower()] = (-1, p)
    return snap

def tree_stats(root):
    n = s = 0
    for r, dirs, files in os.walk(root):
        for f in files:
            try:
                s += os.stat(os.path.join(r, f)).st_size
                n += 1
            except OSError:
                n += 1
    return n, s

def fmt(sz):
    return '%d B' % sz if sz < 1024*1024 else '%.2f MB' % (sz/1048576.0)

src = snapshot(SRC)
dst = snapshot(DST)
n_src, s_src = tree_stats(SRC)
n_dst, s_dst = tree_stats(DST)
print('SRC %s: files=%d size=%s' % (SRC, n_src, fmt(s_src)))
print('DST %s: files=%d size=%s' % (DST, n_dst, fmt(s_dst)))
print('')

missing_in_dst = {k: v for k, v in src.items() if k not in dst}
mismatch = {k: (v, dst[k]) for k, v in src.items() if k in dst and v[0] != dst[k][0] and v[0] >= 0 and dst[k][0] >= 0}
extra_in_dst = {k: v for k, v in dst.items() if k not in src}
unreadable_src = {k: v for k, v in src.items() if v[0] == -1}
unreadable_dst = {k: v for k, v in dst.items() if dst[k][0] == -1}

print('== 在源存在、目标缺失（还没搬过去）: %d' % len(missing_in_dst))
for k, v in sorted(missing_in_dst.items()):
    print('  [%s] %s' % (fmt(v[0]), k.encode('unicode_escape').decode()[:100]))
print('')
print('== 两边都有但大小不一致: %d' % len(mismatch))
for k, (sv, dv) in sorted(mismatch.items()):
    print('  src=%s dst=%s %s' % (fmt(sv[0]), fmt(dv[0]), k.encode('unicode_escape').decode()[:100]))
print('')
print('== 目标多出来（源没有）: %d' % len(extra_in_dst))
for k, v in sorted(extra_in_dst.items())[:20]:
    print('  [%s] %s' % (fmt(v[0]), k.encode('unicode_escape').decode()[:100]))
print('')
print('== 源上不可读（被占用/锁）: %d' % len(unreadable_src))
for k in sorted(unreadable_src):
    print('  ', k.encode('unicode_escape').decode()[:100])
print('== 目标上不可读: %d' % len(unreadable_dst))
for k in sorted(unreadable_dst):
    print('  ', k.encode('unicode_escape').decode()[:100])

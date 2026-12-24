# -*- coding: utf-8 -*-
"""Final safety check then delete D:\ai\video2text\output\ai课程 (source leftover)."""
import os

SRC = r'D:\ai\video2text\output\ai课程'
DST = r'X:\new\ai课程'

def relfiles(root):
    out = {}
    for r, dirs, files in os.walk(root):
        for f in files:
            p = os.path.join(r, f)
            rel = os.path.relpath(p, root).lower()
            try:
                out[rel] = os.stat(p).st_size
            except OSError:
                out[rel] = -2  # exists but unreadable (socket/special file)
    return out

src = relfiles(SRC)
dst = relfiles(DST)
unique = {k: v for k, v in src.items() if k not in dst}
diffsz = {k: (v, dst[k]) for k, v in src.items()
          if k in dst and dst[k] != v and v >= 0 and dst[k] >= 0}
print('source files:', len(src), '| unique to source:', len(unique), '| size-mismatch:', len(diffsz))
for k, v in unique.items():
    print('  UNIQUE [%d B] %s' % (v, k.encode('unicode_escape').decode()[:90]))
for k, (a, b) in diffsz.items():
    print('  DIFF src=%d dst=%d %s' % (a, b, k.encode('unicode_escape').decode()[:90]))
if not unique and not diffsz:
    shutil_count = 0
    for root, dirs, files in os.walk(SRC, topdown=False):
        for f in files:
            os.remove(os.path.join(root, f))
            shutil_count += 1
        for d in dirs:
            try:
                os.rmdir(os.path.join(root, d))
            except OSError:
                pass
    try:
        os.rmdir(SRC)
    except OSError:
        pass
    print('DELETED source dir entirely:', not os.path.isdir(SRC))
else:
    print('NOT deleted — unique/diff files listed above need review')

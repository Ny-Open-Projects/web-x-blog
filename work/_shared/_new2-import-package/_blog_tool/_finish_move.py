# -*- coding: utf-8 -*-
"""Copy the 3 leftover scripts to the target, then verify target states integrity."""
import os, shutil, json

SRC = r'D:\ai\video2text\output\ai课程'
DST = r'X:\new\ai课程'

# 1) copy leftovers
leftovers = [
    r'_blog_tool\_diff_move.py',
    r'_blog_tool\_fix_section4.py',
    r'_blog_tool\_fix_state_paths.py',
]
for rel in leftovers:
    s = os.path.join(SRC, rel)
    d = os.path.join(DST, rel)
    if os.path.isfile(s):
        shutil.copy2(s, d)
        print('copied', rel)

# 2) verify target states: done entries vs files on disk, per course
PROG = os.path.join(DST, 'progress')
for cid in ('mksz1009', 'mksz737', 'mksz920', 'mksz948', 'mksz952'):
    sp = os.path.join(PROG, '_state_%s.json' % cid)
    with open(sp, encoding='utf-8') as f:
        st = json.load(f)
    files = set()
    tdir = os.path.join(DST, cid, 'target')
    for fn in os.listdir(tdir):
        files.add(os.path.normcase(os.path.abspath(os.path.join(tdir, fn))))
    done_files = set()
    missing = []
    for d in (st.get('done') or {}).values():
        fp = d.get('file')
        if not fp:
            continue
        ap = os.path.normcase(os.path.abspath(fp))
        done_files.add(ap)
        if ap not in files:
            missing.append(fp)
    extra = files - done_files
    print('%s: done=%d, files_on_disk=%d, recorded_files_missing_on_disk=%d, disk_files_without_done_entry=%d' % (
        cid, len(st.get('done') or {}), len(files), len(missing), len(extra)))
    for m in missing[:3]:
        print('   MISSING:', m.encode('unicode_escape').decode()[:90])
    for e in list(extra)[:3]:
        print('   EXTRA  :', e.encode('unicode_escape').decode()[:90])
print('verify complete')

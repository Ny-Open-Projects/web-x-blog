# -*- coding: utf-8 -*-
import os, json
OUT = r'D:\ai\video2text\output'
PROG = os.path.join(OUT, 'progress')
for cid in ('mksz1009', 'mksz737', 'mksz920', 'mksz948', 'mksz952'):
    t = os.path.join(OUT, cid, 'target')
    sp = os.path.join(PROG, '_state_%s.json' % cid)
    with open(sp, encoding='utf-8') as f:
        st = json.load(f)
    keep = set()
    for d in (st.get('done') or {}).values():
        if d.get('file'):
            keep.add(os.path.normcase(os.path.abspath(d['file'])))
    removed = []
    for fn in os.listdir(t):
        p = os.path.join(t, fn)
        if os.path.isfile(p) and os.path.normcase(os.path.abspath(p)) not in keep:
            removed.append(fn)
            os.remove(p)
    n = len(os.listdir(t))
    print('%s: files=%d done=%d removed_stray=%d' % (cid, n, len(st.get('done') or {}), len(removed)))

# -*- coding: utf-8 -*-
import os, json
t = r'D:\ai\video2text\output\mksz948\target'
sp = r'D:\ai\video2text\output\progress\_state_mksz948.json'
with open(sp, encoding='utf-8') as f:
    st = json.load(f)
keep = set()
for d in (st.get('done') or {}).values():
    if d.get('file'):
        keep.add(os.path.normcase(os.path.abspath(d['file'])))
removed = []
for fn in os.listdir(t):
    p = os.path.join(t, fn)
    if not os.path.isfile(p):
        continue
    if os.path.normcase(os.path.abspath(p)) not in keep:
        removed.append(fn)
        os.remove(p)
print('removed %d stray file(s):' % len(removed))
for r in removed:
    print('  ', r.encode('unicode_escape').decode()[:80])
print('total files now:', len(os.listdir(t)))

# -*- coding: utf-8 -*-
"""Normalize all state files: target_dir / done[].file must include the ai课程 segment."""
import json, os

PROG = r'D:\ai\video2text\output\ai课程\progress'
CIDS = ['mksz1009', 'mksz737', 'mksz920', 'mksz948', 'mksz952']

for cid in CIDS:
    sp = os.path.join(PROG, '_state_%s.json' % cid)
    with open(sp, encoding='utf-8') as f:
        st = json.load(f)
    old_t = r'D:\ai\video2text\output\%s\target' % cid
    new_t = r'D:\ai\video2text\output\ai课程\%s\target' % cid
    changed = 0
    if st.get('target_dir') and 'ai课程' not in st['target_dir']:
        st['target_dir'] = st['target_dir'].replace(
            os.path.join(r'D:\ai\video2text\output', cid, 'target'), new_t)
        changed += 1
    n_fixed = 0
    for d in (st.get('done') or {}).values():
        fp = d.get('file')
        if fp and 'ai课程' not in fp and (os.path.sep + cid + os.path.sep) in fp:
            d['file'] = fp.replace(
                os.path.join(r'D:\ai\video2text\output', cid, 'target'),
                new_t)
            n_fixed += 1
    st['updated_at'] = __import__('time').strftime('%Y-%m-%d %H:%M:%S')
    with open(sp, 'w', encoding='utf-8') as f:
        json.dump(st, f, ensure_ascii=False, indent=1)
    # verify all done files exist at recorded paths
    missing = [d.get('file') for d in (st.get('done') or {}).values()
               if d.get('file') and not os.path.isfile(d['file'])]
    print('%s: target_dir_fixed=%d, done_paths_fixed=%d, done=%d, missing_files=%d, target_exists=%s' % (
        cid, changed, n_fixed, len(st.get('done') or {}), len(missing),
        os.path.isdir(st.get('target_dir') or '')))
    for m in missing[:3]:
        print('   MISSING:', m.encode('unicode_escape').decode()[:90])

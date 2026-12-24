# -*- coding: utf-8 -*-
import json, os
PROG_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'progress')
for cid in ('mksz948', 'mksz952'):
    with open(os.path.join(PROG_DIR, '_state_%s.json' % cid), encoding='utf-8') as f:
        st = json.load(f)
    cur = st.get('current')
    print(cid, 'done=', len(st['done']), 'failed=', st['failed'])
    print('  current:', json.dumps(cur, ensure_ascii=True)[:200] if cur else None)
    last_done = sorted(st['done'].values(), key=lambda d: d['finished_at'])[-3:]
    for d in last_done:
        print('  recent done:', d['file_name'].encode('unicode_escape').decode()[:60], d['finished_at'])

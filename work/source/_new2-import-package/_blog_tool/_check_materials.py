# -*- coding: utf-8 -*-
import json, os

BASE = r'X:\学习\AI\done\1-resource'
SRC = r'X:\学习\AI\done\1'
PROG_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'progress')

for cid in ('mksz1009', 'mksz737', 'mksz920', 'mksz948', 'mksz952'):
    p = os.path.join(PROG_DIR, '_state_%s.json' % cid)
    with open(p, encoding='utf-8') as f:
        st = json.load(f)
    total = st['total']
    miss_a = [l for l in st['lessons'] if not l['audio_ok']]
    miss_v = [l for l in st['lessons'] if not l['vision_ok']]
    code_missing = []
    code_total = 0
    for l in st['lessons']:
        for group in ('code', 'doc'):
            val = l.get(group) or []
            items = val if isinstance(val, list) else ([val] if isinstance(val, str) else [])
            for s in items:
                if not isinstance(s, str):
                    continue
                code_total += 1
                full = s if os.path.isabs(s) else os.path.join(SRC, st['name'], s)
                if not os.path.exists(full):
                    code_missing.append((l['lesson_no'], s))
    print('%s: lessons=%d, audio missing=%d, vision missing=%d, code/doc refs=%d, broken refs=%d' % (
        cid, total, len(miss_a), len(miss_v), code_total, len(code_missing)))
    for l in miss_a[:3]:
        print('   audio missing:', l['lesson_no'])
    for l in miss_v[:3]:
        print('   vision missing:', l['lesson_no'])
    for no, s in code_missing[:3]:
        print('   broken ref:', no, s.encode('unicode_escape').decode()[:80])

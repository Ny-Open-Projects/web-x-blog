# -*- coding: utf-8 -*-
import json, os
BASE = r'X:\学习\AI\done\1-resource'
for d in os.listdir(BASE):
    mp = os.path.join(BASE, d, 'graph_final', 'mappings.json')
    with open(mp, encoding='utf-8') as f:
        data = json.load(f)
    shown = 0
    for k, v in data.items():
        for field in ('code', 'doc'):
            val = v.get(field)
            if isinstance(val, dict) and shown < 2:
                print(d[:8], k[:30], field, '->', json.dumps(val, ensure_ascii=True)[:300])
                shown += 1
    if shown:
        print('---')

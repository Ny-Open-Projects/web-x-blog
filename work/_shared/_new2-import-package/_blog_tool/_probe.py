# -*- coding: utf-8 -*-
import json, os
BASE = r'X:\学习\AI\done\1-resource'
for d in os.listdir(BASE):
    mp = os.path.join(BASE, d, 'graph_final', 'mappings.json')
    with open(mp, encoding='utf-8') as f:
        data = json.load(f)
    keys = list(data.keys())
    nos = [str(data[k].get('lesson_no')) for k in keys[:5]]
    chapters = []
    for k in keys:
        c = str(data[k].get('chapter'))
        if c not in chapters:
            chapters.append(c)
    print(d[:8], '| first lesson_nos:', nos, '| chapters order:', [c[:6] for c in chapters][:20])

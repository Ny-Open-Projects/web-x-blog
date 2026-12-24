#!/usr/bin/env python3
"""把裁定为「同一道题」的对并成组，给出保留建议。只读。
用法：python3 /tmp/fe26fix/dedup_groups.py → /tmp/fe26fix/dedup/groups.json + 打印
"""
import json
import re
import sys

sys.path.insert(0, '/tmp/fe26fix')
from dedup_verdicts import VERDICT, REST

C = '/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview'
# 标题层先判 D、看题目行后改判的
DEMOTE = {61: 'C', 67: 'C', 83: 'C', 84: 'C', 85: 'C', 139: 'K', 169: 'C', 22: 'K', 90: 'K', 94: 'C'}   # 22/90：signal 的 computed 与 Vue 的 computed 是两套 API，分开成组
cands = json.load(open('/tmp/fe26fix/dedup/cands.json'))
scan = json.load(open('/tmp/fe26fix/dedup/scan.json'))
meta = {}
for r in scan['near']:
    meta[r['a']] = r['pa']; meta[r['b']] = r['pb']


def info(cid):
    rel = meta[cid]
    t = open(C + '/' + rel, encoding='utf-8', errors='replace').read()
    m = re.search(r'^title:\s*\[?[A-Z0-9]+-?\d*\]?\s*(.+)$', t, re.M)
    code = sum(len(x) for x in re.findall(r'```[\w]*\n(.*?)```', t, re.S))
    return {'id': cid, 'path': rel, 'dir': '/'.join(rel.split('/')[:-1]), 'title': (m.group(1) if m else '').strip(),
            'len': len(t), 'code': code, 'damaged': rel[:2].isdigit() and int(rel[:2]) <= 11,
            'marked': bool(re.search(r'^duplicate_of:', t, re.M))}


parent = {}
def find(x):
    while parent.setdefault(x, x) != x:
        parent[x] = parent[parent[x]]; x = parent[x]
    return x
def union(a, b): parent[find(a)] = find(b)

pairs = []
for i, r in enumerate(cands):
    v = VERDICT.get(i, REST)
    v = DEMOTE.get(i, v)
    if v in ('D', 'M'):
        union(r['a'], r['b']); pairs.append((v, r))
groups = {}
for v, r in pairs:
    groups.setdefault(find(r['a']), []).append(r)
out = []
for root, rs in groups.items():
    ids = sorted({x for r in rs for x in (r['a'], r['b'])}, key=lambda s: (s.split('-')[0], int(s.split('-')[1])))
    members = [info(x) for x in ids]
    # 保留规则：篇幅大者优先（内容更完整），同分取编号小者；已打 duplicate_of 标记的不当保留卡
    keep = sorted([m for m in members if not m['marked']], key=lambda m: (-m['len'], m['id']))[0]
    out.append({'keep': keep['id'], 'drop': [m['id'] for m in members if m['id'] != keep['id']], 'members': members,
                'already_marked': all(m['marked'] for m in members if m['id'] != keep['id']),
                'damaged': any(m['damaged'] for m in members)})
out.sort(key=lambda g: (g['damaged'], g['keep']))
# 个别组按「所在专题更对口」指定保留卡（默认规则是篇幅大者）
KEEP_OVERRIDE = {'R19-424': 'useOptimistic 放在 React 手写系列更对口'}
for g in out:
    if g['drop'] and g['keep'] in ('MFW-187',) and 'R19-424' in g['drop']:
        g['drop'] = [m['id'] for m in g['members'] if m['id'] != 'R19-424']
        g['keep'] = 'R19-424'
json.dump(out, open('/tmp/fe26fix/dedup/groups.json', 'w'), ensure_ascii=False, indent=1)
nd = sum(len(g['drop']) for g in out)
print(f"重复组 {len(out)} 组，涉及 {sum(len(g['members']) for g in out)} 张，建议淘汰 {nd} 张；"
      f"其中含 01~11 目录（须等回写后处理）{sum(1 for g in out if g['damaged'])} 组；11-24 已标记 {sum(1 for g in out if g['already_marked'])} 组")
for g in out:
    k = g['members'][[m['id'] for m in g['members']].index(g['keep'])]
    print(f"{'损' if g['damaged'] else '  '}{'已标' if g['already_marked'] else '  '} 留 {g['keep']}({k['len']}字/码{k['code']}) 淘汰 {','.join(g['drop'])} | {k['dir'][:12]} {k['title'][:34]}")

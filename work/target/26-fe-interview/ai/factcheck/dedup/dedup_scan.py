#!/usr/bin/env python3
"""全库重复检测（只读）：同名标题 / 同代码指纹 / 标题与正文近似对。
用法：python3 /tmp/fe26fix/dedup_scan.py   → 写 /tmp/fe26fix/dedup/*.json|md
"""
import collections
import difflib
import glob
import hashlib
import json
import os
import re
import sys

C = '/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview'
OUT = '/tmp/fe26fix/dedup'
os.makedirs(OUT, exist_ok=True)
DAMAGED_DIRS = tuple(f'{i:02d}-' for i in range(1, 12))


def norm(s):
    return re.sub(r'[\s\W_]+', '', s).lower()


def bigrams(s):
    return {s[i:i + 2] for i in range(len(s) - 1)}


def ngrams(s, n=3):
    return {s[i:i + n] for i in range(len(s) - n + 1)}


def jac(a, b):
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def load():
    cards = []
    for p in glob.glob(C + '/**/*.md', recursive=True):
        rel = p[len(C) + 1:]
        top = rel.split('/')[0]
        if top.startswith('_') or rel.startswith('ai/'): continue
        b = os.path.basename(p).split('-')
        if len(b) < 2 or not b[1].isdigit() or not re.match(r'[A-Z][A-Z0-9]*$', b[0]): continue
        t = open(p, encoding='utf-8', errors='replace').read()
        m = re.search(r'^title:\s*\[?[A-Z0-9]+-?\d*\]?\s*(.+)$', t, re.M)
        title = (m.group(1) if m else re.sub(r'^[A-Z0-9]+-\d+-', '', os.path.basename(p)[:-3])).strip()
        ty = re.search(r'^type:\s*(\S+)', t, re.M)
        code = '\n'.join(re.findall(r'```[\w]*\n(.*?)```', t, re.S))
        prose = re.sub(r'```.*?```', '', t, flags=re.S)
        prose = re.sub(r'^---.*?---', '', prose, flags=re.S)
        cards.append({
            'id': b[0] + '-' + b[1], 'path': rel, 'dir': '/'.join(rel.split('/')[:-1]), 'title': title,
            'type': ty.group(1) if ty else '', 'len': len(t), 'code_len': len(code),
            'nt': norm(title), 'bt': bigrams(norm(title)), 'np': ngrams(norm(prose)),
            'cl': {re.sub(r'\s+', ' ', l.strip()) for l in code.split('\n') if l.strip() and not l.strip().startswith('//')},
            'fp': hashlib.md5(re.sub(r'\s+', ' ', code).encode()).hexdigest() if len(code) > 80 else None,
            'damaged': rel.startswith(DAMAGED_DIRS),
        })
    return cards


def main():
    cards = load()
    by = {c['id']: c for c in cards}
    print('题卡', len(cards))
    res = {'cards': len(cards)}

    # 1) 同编号
    dup_id = [k for k, n in collections.Counter(c['id'] for c in cards).items() if n > 1]
    res['same_id'] = [{'id': k, 'paths': [c['path'] for c in cards if c['id'] == k]} for k in dup_id]

    # 2) 同名标题
    tmap = collections.defaultdict(list)
    for c in cards: tmap[c['nt']].append(c)
    res['same_title'] = [{'title': v[0]['title'], 'paths': [c['path'] for c in v]} for v in tmap.values() if len(v) > 1]

    # 3) 同代码指纹
    fmap = collections.defaultdict(list)
    for c in cards:
        if c['fp']: fmap[c['fp']].append(c)
    res['same_code'] = [{'paths': [c['path'] for c in v]} for v in fmap.values() if len(v) > 1]

    # 4) 标题近似：倒排（去掉高频 bigram）取候选，再算精确相似
    inv = collections.defaultdict(list)
    for i, c in enumerate(cards):
        for g in c['bt']: inv[g].append(i)
    pair_cnt = collections.Counter()
    for g, lst in inv.items():
        if len(lst) > 400 or len(lst) < 2: continue
        for a in range(len(lst)):
            for b in range(a + 1, len(lst)):
                pair_cnt[(lst[a], lst[b])] += 1
    near = []
    for (a, b), shared in pair_cnt.items():
        x, y = cards[a], cards[b]
        if min(len(x['bt']), len(y['bt'])) == 0: continue
        jb = len(x['bt'] & y['bt']) / len(x['bt'] | y['bt'])
        if jb < 0.35: continue
        ts = difflib.SequenceMatcher(None, x['nt'], y['nt']).ratio()
        if ts < 0.55 and jb < 0.6: continue
        ps = jac(x['np'], y['np'])
        cs = jac(x['cl'], y['cl'])
        near.append({'a': x['id'], 'b': y['id'], 'pa': x['path'], 'pb': y['path'], 'same_dir': x['dir'] == y['dir'],
                     'ta': x['title'], 'tb': y['title'], 'type': (x['type'], y['type']), 'ts': round(ts, 2), 'tj': round(jb, 2),
                     'ps': round(ps, 2), 'cs': round(cs, 2), 'len': (x['len'], y['len']), 'code': (x['code_len'], y['code_len']),
                     'damaged': (x['damaged'], y['damaged'])})
    near.sort(key=lambda r: -r['ts'])
    res['near'] = near
    json.dump(res, open(OUT + '/scan.json', 'w'), ensure_ascii=False, indent=1)
    print('同编号', len(res['same_id']), '| 同名标题', len(res['same_title']), '| 同代码指纹', len(res['same_code']), '| 标题近似对', len(near))
    for r in res['same_id']: print('  同编号', r)
    for r in res['same_title'][:20]: print('  同名', r['title'][:40], r['paths'])
    for r in res['same_code'][:20]: print('  同代码', r['paths'])
    print('--- 近似对（标题相似 ≥ 0.6 或正文 ≥ 0.3）')
    for r in near:
        if r['ts'] >= 0.6 or r['ps'] >= 0.3:
            print(f"  {r['ts']:.2f}/{r['tj']:.2f} 正文{r['ps']:.2f} 代码{r['cs']:.2f} {'同' if r['same_dir'] else '跨'} {'损' if any(r['damaged']) else '  '} "
                  f"{r['a']} ~ {r['b']} | {r['ta'][:26]} ‖ {r['tb'][:26]}")


if __name__ == '__main__':
    main()

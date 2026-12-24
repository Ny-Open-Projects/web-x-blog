#!/usr/bin/env python3
"""重复候选精筛（只读）：去掉「笔试：/手写/迷你/简版」这类套话后再比标题核心，同题型才算重复候选。
用法：python3 /tmp/fe26fix/dedup_cands.py → /tmp/fe26fix/dedup/cands.json，并打印清单
"""
import difflib
import json
import re
import sys

C = '/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview'
BOILER = [
    r'^笔试题?[：:——\s]*', r'^笔试手写[：:]?', r'^手写一个?', r'^手写[：:]?', r'^面试题?[：:]?', r'^实现一个?', r'^实现[：:]?',
    r'^笔试手写[：:]?', r'迷你', r'简版', r'简化版', r'核心$', r'（高频压轴）', r'（高频）', r'？$', r'\?$', r'。$',
    r'[（(][^）)]{0,40}[）)]',   # 括号补充说明先去掉，另行比较
]


def core(title):
    s = title
    for b in BOILER:
        s = re.sub(b, '', s)
    return re.sub(r'[\s\W_]+', '', s).lower()


def brief(rel, n=9):
    t = open(C + '/' + rel, encoding='utf-8', errors='replace').read()
    body = re.sub(r'^---.*?---\s*', '', t, flags=re.S)
    lines = [l.strip() for l in body.split('\n') if l.strip()]
    out = []
    for l in lines:
        if l.startswith('```'): break
        out.append(l[:150])
        if len(out) >= n: break
    return out


def main():
    R = json.load(open('/tmp/fe26fix/dedup/scan.json'))
    by = {}
    for r in R['near']:
        by[r['a']] = r['pa']; by[r['b']] = r['pb']
    cands = []
    for r in R['near']:
        if r['type'][0] != r['type'][1] or not r['type'][0]: continue
        ca, cb = core(r['ta']), core(r['tb'])
        if not ca or not cb: continue
        ts = difflib.SequenceMatcher(None, ca, cb).ratio()
        contain = ca in cb or cb in ca
        if ts >= 0.8 or contain or r['ps'] >= 0.3:
            cands.append({**r, 'ts2': round(ts, 2), 'contain': contain, 'ca': ca, 'cb': cb})
    cands.sort(key=lambda r: (-(r['ts2'] + (0.2 if r['contain'] else 0) + r['ps'] / 2), r['a']))
    json.dump(cands, open('/tmp/fe26fix/dedup/cands.json', 'w'), ensure_ascii=False, indent=1)
    print('同题型候选对：', len(cands), '涉及卡片', len({r['a'] for r in cands} | {r['b'] for r in cands}))
    lo, hi = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (0, len(cands))
    for i, r in enumerate(cands):
        if not (lo <= i < hi): continue
        flag = '损' if any(r['damaged']) else '  '
        print(f"\n#{i} [{flag}] 核心{r['ts2']:.2f} 正文{r['ps']:.2f} 代码{r['cs']:.2f} {r['type'][0][:2]} 字数{r['len'][0]}/{r['len'][1]} 代码{r['code'][0]}/{r['code'][1]} "
              f"{r['a']} ~ {r['b']}")
        print('   A:', r['pa'])
        print('   B:', r['pb'])
        for l in brief(r['pa'], 5): print('     A|', l)
        for l in brief(r['pb'], 5): print('     B|', l)


if __name__ == '__main__':
    main()

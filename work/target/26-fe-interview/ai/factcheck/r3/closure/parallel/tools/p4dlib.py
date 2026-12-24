import os

ROOT = '/Users/Wang/Code/github/web-x-blog/work/target/26-fe-interview/'
touched = []


def find(cid):
    hits = []
    for dp, dn, fn in os.walk(ROOT):
        base = os.path.basename(dp)
        if '_archive' in dp or base == 'ai' or base.startswith('_'):
            continue
        for f in fn:
            if f.endswith('.md') and (f.startswith(cid + '-') or f.startswith(cid + '.')):
                hits.append(os.path.join(dp, f))
    assert len(hits) == 1, (cid, hits)
    return hits[0]


def rep(cid, old, new, times=1):
    p = find(cid)
    s = open(p, encoding='utf-8').read()
    c = s.count(old)
    assert c == times, f'{cid}: count={c} expect={times} for {old[:70]!r}'
    s = s.replace(old, new)
    open(p, 'w', encoding='utf-8').write(s)
    if p not in touched:
        touched.append(p)


def dump_touched(path):
    with open(path, 'a', encoding='utf-8') as f:
        for p in touched:
            f.write(p + '\n')
    print(f'touched {len(touched)} files -> {path}')

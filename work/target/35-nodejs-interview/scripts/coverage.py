#!/usr/bin/env python3
"""考点覆盖核对: python3 -I scripts/coverage.py [模块...] [--deep]
题量按子专题名（question.topic）计数；考察点按关键词在 tags/stem/answer/options/explain 中出现与否判定。
子专题名以 * 开头时不限 topic，在整个模块内核对；关键词含 / 时任一别名命中即可。
--deep 额外列出支撑题数不足 3 题的考点（大纲要求每个核心考点至少 3 题）。"""
import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from checklist import CHECKLIST

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load():
    rows = []
    for fp in glob.glob(os.path.join(ROOT, 'data', '*', '*.jsonl')):
        for line in open(fp, encoding='utf-8'):
            if line.strip():
                rows.append(json.loads(line))
    return rows


def main():
    deep = '--deep' in sys.argv
    want = [a for a in sys.argv[1:] if not a.startswith('--')]
    rows = load()
    miss_total = short_total = thin_total = 0
    thin = []
    for mod, subs in CHECKLIST.items():
        if want and mod not in want:
            continue
        part = [q for q in rows if q['module'] == mod]
        print(f'\n[{mod}] 实盘 {len(part)}')
        for name, quota, keys in subs:
            # 「*」开头：不限 topic，整个模块内核对；关键词含「/」：任一别名命中即可
            sub = part if name.startswith('*') else [q for q in part if q['topic'] == name]
            # 选择题的 answer 只是字母，须把选项与解析一并纳入检索
            blobs = [(' '.join(q.get('tags', [])) + q['stem'] + q['answer'] + ' '.join(q.get('options', [])) + q.get('explain', '')).lower() for q in sub]
            hit = lambda b, k: any(a.strip().lower() in b for a in k.split('/'))
            miss = [k for k in keys if not any(hit(b, k) for b in blobs)]
            short = 0 if name.startswith('*') else max(0, quota - len(sub))
            miss_total += len(miss)
            short_total += short
            if deep:
                for k in keys:
                    n = sum(1 for b in blobs if hit(b, k))
                    if 0 < n < 3:
                        thin.append((mod, name, k, n))
                        thin_total += 1
            if miss or short:
                print(f'  ❌ {name} {len(sub)}/{quota}' + (f'  缺题 {short}' if short else '') +
                      (f'  缺考点: {"、".join(miss)}' if miss else ''))
    print(f'\n合计：缺题 {short_total}，缺考点 {miss_total}' + (f'，支撑不足 3 题的考点 {thin_total}' if deep else ''))
    if deep:
        by = {}
        for mod, name, k, n in thin:
            by.setdefault(mod, []).append(f'{name.lstrip("*")}/{k}({n})')
        for mod in sorted(by):
            print(f'  [{mod}] {len(by[mod])}: ' + '、'.join(by[mod]))


main()

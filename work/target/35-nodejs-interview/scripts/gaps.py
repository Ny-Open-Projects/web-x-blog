#!/usr/bin/env python3
"""列出支撑题数不足的考点: python3 -I scripts/gaps.py <模块...> [--min N]
口径与 coverage.py 一致：子专题以 * 开头时在整个模块内核对；关键词含 / 时任一别名命中即可。
输出每个考点当前有几道题提到它，用于补题前领任务、补题后复核。"""
import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from checklist import CHECKLIST

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = [json.loads(l) for fp in glob.glob(os.path.join(ROOT, 'data', '*', '*.jsonl'))
        for l in open(fp, encoding='utf-8') if l.strip()]


def blob(q):
    # 选择题的 answer 只是字母，须把选项与解析一并纳入检索
    return (' '.join(q.get('tags', [])) + q['stem'] + q['answer'] + ' '.join(q.get('options', [])) + q.get('explain', '')).lower()


def hit(b, k):
    return any(a.strip().lower() in b for a in k.split('/'))


def main():
    want = [a for a in sys.argv[1:] if not a.startswith('--')]
    mn = 3
    if '--min' in sys.argv:
        mn = int(sys.argv[sys.argv.index('--min') + 1])
        want = [a for a in want if a != str(mn)]
    total = 0
    for mod in want or CHECKLIST:
        part = [blob(q) for q in rows if q['module'] == mod]
        out = []
        for name, quota, keys in CHECKLIST[mod]:
            lack = [f'{k}({sum(1 for b in part if hit(b, k))})' for k in keys if sum(1 for b in part if hit(b, k)) < mn]
            short = 0 if name.startswith('*') else max(0, quota - len(part))
            if lack or short:
                out.append(f'  {name}' + (f' [缺题 {short}]' if short else '') + ': ' + '、'.join(lack))
                total += len(lack) + short
        print(f'[{mod}] 实盘 {len(part)}，待补 {sum(1 for _ in out)} 组')
        print('\n'.join(out))
    print(f'合计待补：考点 {total}')


main()

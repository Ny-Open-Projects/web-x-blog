#!/usr/bin/env python3
"""写入 L1/L5 分级批次: python3 -I scripts/write_level.py /tmp/c35_last_batch.py <模块> <L1|L5>
批次文件由 load_batch.py 生成；按 ID 号段路由到 data/<x>/<模块>-L1.jsonl 或 -L5.jsonl。
写前校验：ID 不与全库冲突、模块一致、level 与目标级别一致；全部通过才落盘。"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
SUB = {'A': 'a', 'B': 'b', 'C': 'c', 'D': 'd'}


def all_ids():
    ids = set()
    for d, _, fs in os.walk(DATA):
        for f in fs:
            if not f.endswith('.jsonl') or f.endswith('.bak'):
                continue
            with open(os.path.join(d, f), encoding='utf-8') as fh:
                for line in fh:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        ids.add(json.loads(line)['id'])
                    except Exception:
                        pass
    return ids


def main():
    batch, mod, level = sys.argv[1], sys.argv[2], sys.argv[3]
    ns = {}
    with open(batch, encoding='utf-8') as fh:
        exec(fh.read(), ns)
    qs = ns['qs']
    existing = all_ids()
    for q in qs:
        assert q['id'] not in existing, f'ID 已存在: {q["id"]}'
        assert q['module'] == mod, f'模块不符: {q["id"]}'
        assert q['level'] == level, f'级别不符: {q["id"]} 期望 {level} 实为 {q["level"]}'
    target = os.path.join(DATA, SUB[mod[0]], f'{mod}-{level}.jsonl')
    with open(target, 'a', encoding='utf-8') as fh:
        for q in qs:
            fh.write(json.dumps(q, ensure_ascii=False) + '\n')
    print(f'已写入 {len(qs)} 题 -> {os.path.relpath(target, ROOT)} '
          f'({qs[0]["id"]} ~ {qs[-1]["id"]})')


main()

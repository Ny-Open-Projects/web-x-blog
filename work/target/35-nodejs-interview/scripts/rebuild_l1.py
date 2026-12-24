#!/usr/bin/env python3
"""从 spec 直接重建各模块的 L1 分片（不经过类型转换，保留 spec 原始格式）。

用法: python3 -I scripts/rebuild_l1.py
行为:
  1. 扫描 /tmp/spec*.json，汇总各模块的 L1 条目
  2. 生成块文件（按 spec 原格式：带 options 的为 W 型，其余为 I 型）
  3. 追加写入 data/<区>/<模块>-L1.jsonl（自动跳过已存在的 ID）
"""
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUB = {'A': 'a', 'B': 'b', 'C': 'c', 'D': 'd'}

# 重建编号起点（避开已有 ID）
START = {
    'A01': 800, 'A02': 1200, 'A03': 700, 'A04': 800, 'A05': 700, 'A06': 700,
    'A07': 700, 'A08': 700, 'A09': 700, 'A10': 500, 'A11': 500, 'A12': 500,
    'A13': 700, 'A14': 500, 'A15': 500,
    'B01': 800, 'B02': 500, 'B03': 500, 'B04': 500, 'B05': 500, 'B06': 500,
    'B07': 500, 'B08': 500, 'B09': 500, 'B10': 400, 'B11': 500,
    'C01': 500, 'C02': 500, 'C03': 500, 'C04': 500,
}
for i in range(1, 17):
    START['D%02d' % i] = 300

GEN = ['这道题的判断依据是什么？', '实际排查时第一步先看什么？']


def collect():
    out = {}
    for f in sorted(glob.glob('/tmp/spec*.json')):
        try:
            d = json.load(open(f, encoding='utf-8'))
        except Exception:
            continue
        for mod, lv in d.items():
            for level, items in lv.items():
                if level != 'L1':
                    continue
                for it in items:
                    it = dict(it)
                    it['__src'] = f
                    out.setdefault(mod, []).append(it)
    return out


def render(mod, items, level='L1', diff=1, freq='高频'):
    blocks = []
    for it in items:
        topic = it['topic']
        if it.get('options'):
            opts = [str(o).strip() for o in it['options']]
            assert len(opts) == 4 and len(set(opts)) == 4, f'{topic} 选项需 4 个互不相同'
            body = [f"@ W {topic} | {level} | {diff} | {freq} | 专项",
                    "S: " + it['stem'], "O: " + ";;".join(opts), "E: " + it['explain']]
        else:
            fups = it.get('followups') or []
            if isinstance(fups, str):
                fups = [x.strip() for x in fups.split(';;') if x.strip()]
            fups = [str(x).strip() for x in fups if str(x).strip()]
            if len(fups) < 2:
                fups = GEN[:]
            for x in fups:
                assert x.endswith('？'), f'{topic} 追问未以？结尾'
            body = [f"@ I {topic} | {level} | {diff} | {freq} | 专项",
                    "S: " + it['stem'], "A: " + it['answer'], "F: " + ";;".join(fups)]
        blocks.append('\n'.join(body))
    return '\n\n'.join(blocks) + '\n'


def existing_ids():
    ids = set()
    for d, _, fs in os.walk(os.path.join(ROOT, 'data')):
        for f in fs:
            if not f.endswith('.jsonl'):
                continue
            for l in open(os.path.join(d, f), encoding='utf-8'):
                l = l.strip()
                if not l:
                    continue
                try:
                    ids.add(json.loads(l)['id'])
                except Exception:
                    pass
    return ids


def main():
    src = collect()
    used = existing_ids()
    total = 0

    for mod in sorted(src):
        items = src[mod]
        if mod not in START:
            print('跳过(无编号规划):', mod)
            continue
        # 取从 START 开始连续空闲的号段
        n = len(items)
        start = None
        for s in range(START[mod], START[mod] + 2000):
            if all(f'{mod}-{s+i:04d}' not in used for i in range(n)):
                start = s
                break
        if start is None:
            print('无可用号段:', mod)
            continue

        blk = '/tmp/rebuild_%s_L1.txt' % mod
        open(blk, 'w', encoding='utf-8').write(render(mod, items))
        r = subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'scripts/load_batch.py'),
                            blk, mod, str(start)], capture_output=True, text=True)
        if r.returncode != 0:
            print('校验失败', mod, r.stderr.strip().split('\n')[-1])
            continue
        r2 = subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'scripts/write_level.py'),
                             '/tmp/c35_last_batch.py', mod, 'L1'], capture_output=True, text=True)
        if r2.returncode != 0:
            print('写入失败', mod, r2.stderr.strip().split('\n')[-1])
            continue
        print('%s: %d 题' % (mod, n))
        total += n

    print('合计重建', total, '题')


main()

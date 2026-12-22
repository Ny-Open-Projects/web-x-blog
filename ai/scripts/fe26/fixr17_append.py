#!/usr/bin/env python3
"""把 reports/gNNN.md 的「需修」表追加成 fix-R17.md 的一节（编号条目 + 一行验证）。

用法（仓库根目录下执行）：
  python3 ai/scripts/fe26/fixr17_append.py 208 --title "22-Agent前端专题/… AGT 42 张 + …" --total 45 \
      --fix "29 张修复 + NODE-008 清残留" --verify "45 个代码块 OK 45…"
  报告里同一节已存在时拒绝重复追加；表格行解析不全（单元格里混进了竖线）时也拒绝。
"""
import argparse
import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
R3 = REPO / 'work/target/26-fe-interview/ai/factcheck/r3'
ap = argparse.ArgumentParser()
ap.add_argument('group')
ap.add_argument('--title', required=True)
ap.add_argument('--total', type=int, required=True)
ap.add_argument('--fix', required=True)
ap.add_argument('--verify', required=True)
a = ap.parse_args()
rep = (R3 / f'reports/g{a.group}.md').read_text(encoding='utf-8')
sec = rep.split('## 需修', 1)[1].split('\n## ', 1)[0]
rows = re.findall(r'^\| (\d+) \| ([A-Z][A-Z0-9]*-\d+) \| ([^|]+?) \| (.+) \|$', sec, re.M)
lines = [l for l in sec.splitlines() if l.startswith('| ') and not l.startswith('| #') and not l.startswith('|---')]
assert len(rows) == len(lines), f'表里有解析不了的行：共 {len(lines)} 行，只解析出 {len(rows)} 行'
assert [int(r[0]) for r in rows] == list(range(1, len(rows) + 1)), '编号不连续'
fix = R3 / 'fix-R17.md'
txt = fix.read_text(encoding='utf-8')
assert f'\n## g{a.group}（' not in txt, f'fix-R17 里已有 g{a.group} 一节'
body = '\n'.join(f'{i}. **{cid}**（{cat}）：{desc}' for i, (_, cid, cat, desc) in enumerate(rows, 1))
out = txt.rstrip('\n') + '\n\n' + f'## g{a.group}（{a.title}，{a.total} 卡，{a.fix}）\n\n' + body + f'\n验证：{a.verify}\n'
fix.write_text(out, encoding='utf-8')
print(f'fix-R17 追加 g{a.group}：{len(rows)} 条')

#!/usr/bin/env python3
"""报告辅助：把某组的修前备份与修后题卡逐张做 diff（0 行上下文），方便照着写「问题 → 改法」。

用法（仓库根目录下执行）：python3 ai/scripts/fe26/before_diff.py 208 [AGT AIC …]
  备份目录 ai/backups/fe26/before/g<NNN>/ 里有的卡才比对；没有新代码文件的卡标注「只动正文」。
"""
import difflib
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO / 'ai/scripts'))
from fe26_fix import card  # noqa: E402


def card_exact(cid, bak):
    """同名多份卡（如 g171 的 V3-227）按备份完整文件名精确匹配，避免 card(cid) 命中多张。"""
    try:
        return card(cid)
    except SystemExit:
        hits = list((REPO / 'work/target/26-fe-interview').glob(f'**/{cid}-*.md'))
        exact = [p for p in hits if p.name == bak.name]
        if len(exact) == 1:
            return exact[0]
        raise

group = sys.argv[1]
prefixes = sys.argv[2:]
BEFORE = REPO / f'ai/backups/fe26/before/g{group}'
NEW = REPO / f'ai/backups/fe26/new/g{group}'
FENCE = re.compile(r'```(\w+)\n([\s\S]*?)```')
LANGS = {'javascript', 'js', 'typescript', 'ts', 'jsx', 'tsx'}


def code_of(text):
    blocks = [m for m in FENCE.finditer(text) if m.group(1) in LANGS]
    return '\n'.join(m.group(2) for m in blocks)


for bak in sorted(BEFORE.glob('*.md')):
    cid = bak.name.split('-')[0] + '-' + bak.name.split('-')[1]
    if prefixes and not any(cid.startswith(p) for p in prefixes):
        continue
    before = code_of(bak.read_text(encoding='utf-8'))
    cur = card_exact(cid, bak)
    after = code_of(cur.read_text(encoding='utf-8'))
    outside_b = FENCE.sub('```', bak.read_text(encoding='utf-8'))
    outside_a = FENCE.sub('```', cur.read_text(encoding='utf-8'))
    print(f'=================== {cid}  代码{"有改动" if before != after else "未动"} / 代码块以外{"有改动" if outside_b != outside_a else "未动"} / 新代码文件{"有" if (NEW / f"{cid}.js").exists() else "无"}')
    for line in difflib.unified_diff(before.splitlines(), after.splitlines(), lineterm='', n=0):
        if line.startswith(('---', '+++')):
            continue
        print(line)

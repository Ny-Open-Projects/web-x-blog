#!/usr/bin/env python3
"""r3 分组的残留 / 悬空引用扫描。用法（仓库根目录）：python3 ai/scripts/fe26/residue.py 203
查四类：围栏是否闭合、源书导航 / 章节跳转残留行、题面里的破折号、跨卡引用是否实查存在。"""
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3] / 'work/target/26-fe-interview'
group = sys.argv[1].lstrip('g')
cards = [ROOT / l.strip() for l in (ROOT / f'ai/factcheck/r3/groups/g{int(group):03d}.txt').read_text(encoding='utf-8').splitlines() if l.strip()]

ids = set()
for d, _, fs in os.walk(ROOT):
    if '/_' in d or d.endswith('/ai'):
        continue
    for f in fs:
        if f.endswith('.md') and not f.startswith('_'):
            m = re.match(r'([A-Z][A-Z0-9]{0,5}-\d{2,4})-', f)
            if m:
                ids.add(m.group(1))

NAV = re.compile(r'源书|上一[章节篇]|下一[章节篇]|返回目录|回到目录|本章目录|全系列目录|原文链接|原文地址|点击(查看|跳转)|本节速览|^\s*>\s*(目录|导航)|\[\^|\]\(\.\./|\]\(#')
REF = re.compile(r'\b([A-Z][A-Z0-9]{0,5}-\d{2,4})\b')
fence_bad, nav_hits, dash_cards, ref_total, dangling = [], [], [], 0, []
for p in cards:
    t = p.read_text(encoding='utf-8')
    own = re.match(r'([A-Z][A-Z0-9]{0,5}-\d{2,4})-', p.name).group(1)
    fences = [l for l in t.split('\n') if l.lstrip().startswith('```')]
    if len(fences) % 2:
        fence_bad.append(own)
    # 导航残留只看代码块之外的文本（代码里的 [^/] 之类会误报）；行号按原文计
    in_code, lineno = False, 0
    for l in t.split('\n'):
        lineno += 1
        if l.lstrip().startswith('```'):
            in_code = not in_code
            continue
        if not in_code and NAV.search(l):
            nav_hits.append(f'{own}:{lineno}: {l.strip()[:60]}')
    face = [l for l in t.split('\n') if l.startswith('**答**') or l.startswith('- ') or l.startswith('**评分点**') or l.startswith('## ')]
    if any('——' in l or '—' in l for l in face):
        dash_cards.append(own)
    # 跨卡引用：题面与代码里的「卡号」是否真有这张卡（源书的概念编号查不到属预期，收尾时统一做链接终验）
    for m in REF.finditer(t):
        rid = m.group(1)
        if rid == own:
            continue
        ref_total += 1
        if rid not in ids:
            dangling.append(f'{own} → {rid}')

print(f'g{group}: 卡 {len(cards)} 张')
print('  围栏不闭合:', '、'.join(fence_bad) or '无')
print('  导航 / 跳转残留:', '、'.join(nav_hits) or '无')
print(f'  题面含破折号: {len(dash_cards)} 张 →', ' '.join(dash_cards))
print(f'  跨卡引用 {ref_total} 处，悬空 {len(dangling)} 处 →', dangling[:12], '…' if len(dangling) > 12 else '')

#!/usr/bin/env python3
"""花括号缩进体检：每个 `}` / `};` 所在列，应等于配对 `{` 所在行的缩进（或 `{` 自己的列）。只读。
用法（仓库根目录）：python3 ai/scripts/fe26/indent_check.py 203 204"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3] / 'work/target/26-fe-interview'
CODE = {'javascript', 'typescript', 'js', 'ts', 'jsx', 'tsx'}


def strip(l):
    l = re.sub(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|`(?:\\.|[^`\\])*`", 'S', l)
    return l.split('//')[0]


def check(code):
    """只查「单独成行的收尾行」（} / }; / }) 等）：它的列要么等于开括号所在行的缩进，要么等于开括号自己的列。"""
    stack, bad = [], []
    for n, raw in enumerate(code.split('\n'), 1):
        l = strip(raw)
        ind = len(raw) - len(raw.lstrip(' '))
        for i, ch in enumerate(l):
            if ch in '([{':
                stack.append((ch, i, ind, n))
            elif ch in ')]}':
                if not stack:
                    continue
                o, ocol, oind, on = stack.pop()
                if ch == '}' and o == '{' and on != n:
                    rest = l[i:]
                    if l[:i].strip():
                        continue   # 行内收尾（后面还跟着其他内容）不查
                    if re.match(r'^\}[;,)}\]]*(\s*(else|catch|finally|while)\b.*|\s*\)\s*=>\s*.*)?;?\s*$', rest) and i not in (oind, ocol, oind - 4):   # oind-4：`{` 落在续行上时，收尾对齐到语句行
                        bad.append((n, i, on, oind))
    return bad


for g in sys.argv[1:]:
    out = {}
    for rel in (ROOT / f'ai/factcheck/r3/groups/g{int(g):03d}.txt').read_text(encoding='utf-8').splitlines():
        rel = rel.strip()
        if not rel:
            continue
        t = (ROOT / rel).read_text(encoding='utf-8')
        for lang, code in re.findall(r'```(\w+)\n(.*?)```', t, re.S):
            if lang in CODE:
                b = check(code)
                if b:
                    out[rel.split('/')[-1][:12]] = b[:4]
    print(f'g{g}: 缩进可疑 {len(out)} 张')
    for k, v in out.items():
        print('   ', k, v)

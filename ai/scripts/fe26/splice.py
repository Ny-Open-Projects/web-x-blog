#!/usr/bin/env python3
"""整块替换（按组参数化，JS / TS / JSX / TSX 围栏都支持）：把 ai/backups/fe26/new/g<NNN>/<卡号>.js 写进题卡唯一的代码块。

用法（仓库根目录下执行）：python3 ai/scripts/fe26/splice.py 203 [--dry] ZSM-133 MFW-019 ...
  1. 新代码先按题卡代码块的语言用 esbuild 做语法检查（标成 javascript / typescript 的块里有 JSX 时按 jsx 再试一次）；
  2. 原卡只备份一次到 ai/backups/fe26/before/g<NNN>/（该目录被 .gitignore 忽略；已提交过的卡也可以用 git show HEAD: 取修前版本）；
  3. 只替换代码围栏与闭合围栏之间的内容，题卡的语言标记、题面与评分点不动。
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO / 'ai/scripts'))
from fe26_fix import card  # noqa: E402

group = sys.argv[1]
NEW = REPO / f'ai/backups/fe26/new/g{group}'
BEFORE = REPO / f'ai/backups/fe26/before/g{group}'
ESBUILD = REPO / 'ai/scripts/fe26tools/node_modules/esbuild'
dry = '--dry' in sys.argv
FENCE = re.compile(r'```(\w+)\n([\s\S]*?)```')
LANGS = {'javascript': 'js', 'js': 'js', 'typescript': 'ts', 'ts': 'ts', 'jsx': 'jsx', 'tsx': 'tsx'}
bad = 0
for cid in [a for a in sys.argv[2:] if not a.startswith('--')]:
    src = NEW / f'{cid}.js'
    if not src.exists():
        bad += 1
        print(f'{cid}: 找不到新代码 {src}')
        continue
    p = card(cid)
    text = p.read_text(encoding='utf-8')
    blocks = [m for m in FENCE.finditer(text) if m.group(1) in LANGS]
    if len(blocks) != 1:
        bad += 1
        print(f'{cid}: JS/TS 代码块不是恰好一个（{len(blocks)}）')
        continue
    lang = blocks[0].group(1)
    code = src.read_text(encoding='utf-8').rstrip('\n')
    chk = subprocess.run(
        ['node', '-e',
         "const es=require(process.argv[1]);"
         "const src=require('fs').readFileSync(0,'utf8');const ls=process.argv.slice(2);let e0;"
         "for(const l of ls){try{es.transformSync(src,{loader:l,format:'cjs',target:'esnext'});process.exit(0)}catch(e){e0=e}}"
         "console.error(String(e0.errors?e0.errors.map(x=>x.text+' @'+x.location.line+':'+x.location.column).join('\\n'):e0));process.exit(1)",
         str(ESBUILD),
         # 标成 javascript 的块里可能有 JSX、甚至直接写了 TS 类型标注（实跑器会自动识别成 ts）：
         # js 过不了依次按 jsx、ts、tsx 再试（与实跑器的回退一致）
         *({'js': ['js', 'jsx', 'ts', 'tsx'], 'ts': ['ts', 'tsx', 'js', 'jsx']}.get(LANGS[lang], [LANGS[lang]]))],
        input=code, capture_output=True, text=True)
    if chk.returncode:
        bad += 1
        print(f'{cid}: 语法检查失败\n{chk.stderr}')
        continue
    a, b = blocks[0].start(2), blocks[0].end(2)   # [a, b) 是围栏内的内容；text[b:] 以闭合围栏开头
    old_lines = text[a:b].count('\n') + 1
    new_lines = code.count('\n') + 1
    if dry:
        print(f'{cid}: [{lang}] 行数 {old_lines} → {new_lines}（dry，未写）')
    else:
        BEFORE.mkdir(parents=True, exist_ok=True)
        bak = BEFORE / p.name
        if not bak.exists():
            shutil.copy2(p, bak)
        p.write_text(text[:a] + code + '\n' + text[b:], encoding='utf-8')   # 闭合围栏前必须有换行
        print(f'{cid}: [{lang}] 行数 {old_lines} → {new_lines} 已写入')
print('未通过：', bad)

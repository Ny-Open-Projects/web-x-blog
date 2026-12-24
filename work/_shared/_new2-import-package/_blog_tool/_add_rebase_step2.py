# -*- coding: utf-8 -*-
"""Insert the rebase step into HANDOFF.md section five (generic, line-based)."""
import io, os
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
p = os.path.join(ROOT, 'HANDOFF.md')
with io.open(p, encoding='utf-8') as f:
    lines = f.read().splitlines()
step = ('0. 【每次搬家后必做】把整个目录放到最终位置后，运行一次 '
        '`python %s\\rebase.py` ——它会自定位任务包根目录，把状态文件、blog_cli.py、'
        'HANDOFF.md、PROMPT 里记录的所有路径自动改写为当前位置（幂等，可重复运行；'
        '运行后核对输出里各课 MISSING=0）。' % HERE)
out, inserted, i = [], False, 0
while i < len(lines):
    line = lines[i]
    if not inserted and '整体带到新电脑' in line and line.strip().startswith('1.'):
        out.append(step)
        out.append(line)
        inserted = True
        i += 1
        continue
    out.append(line)
    i += 1
if not inserted:
    # fallback: insert right after the section-five header
    for idx, line in enumerate(out):
        if line.startswith('## 五、'):
            out.insert(idx + 2, step)
            inserted = True
            break
with io.open(p, 'w', encoding='utf-8') as f:
    f.write('\n'.join(out) + '\n')
print('inserted:', inserted, '| HANDOFF:', p)

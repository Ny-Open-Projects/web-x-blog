# -*- coding: utf-8 -*-
import io, os
p = os.path.join(r'X:\new\ai课程', 'HANDOFF.md')
with io.open(p, encoding='utf-8') as f:
    t = f.read()
old = """## 五、在新电脑恢复运行（checklist）

1. 把 `D:\\ai\\video2text\\output\\ai课程\\` 整体带到新电脑（产物、状态、工具、文档全在此目录内）。"""
new = """## 五、在新电脑恢复运行（checklist）

0. 【每次搬家后必做】把整个目录放到最终位置后，运行一次 `python <该目录>\\_blog_tool\\rebase.py`
   ——它会自定位任务包根目录，把状态文件、blog_cli.py、HANDOFF.md、PROMPT 里记录的所有路径
   自动改写为当前位置（幂等，可重复运行；运行后核对输出里各课 MISSING=0）。
1. 把整个目录带到新电脑（产物、状态、工具、文档全在此目录内）。"""
assert old in t, 'anchor not found'
t = t.replace(old, new)
with io.open(p, 'w', encoding='utf-8') as f:
    f.write(t)
print('checklist updated, rebase step inserted')

# -*- coding: utf-8 -*-
import io, os
p = r'X:\new\ai课程\HANDOFF.md'
with io.open(p, encoding='utf-8') as f:
    t = f.read()

old0 = ("0. 【每次搬家后必做】把整个目录放到最终位置后，运行一次 "
        "`python X:\\new\\ai课程\\_blog_tool\\rebase.py` ——它会自定位任务包根目录，把状态文件、blog_cli.py、HANDOFF.md、PROMPT 里记录的所有路径自动改写为当前位置（幂等，可重复运行；运行后核对输出里各课 MISSING=0）。")
new0 = ("0. 【每次搬家后必做】把整个目录放到最终位置后，运行一次 "
        "`python <包根>\\_blog_tool\\rebase.py`（<包根> = ai课程 目录在新电脑上的实际路径）"
        "——它会自定位任务包根目录，把状态文件、blog_cli.py、HANDOFF.md、PROMPT 里记录的所有路径自动改写为当前位置（幂等，可重复运行；运行后核对输出里各课 MISSING=0）。")
assert old0 in t, 'step0 anchor not found'
t = t.replace(old0, new0)

old6 = "6. 完成率排序策略（用户指定）：**优先把完成率最高的课推完，最多 2 门课并行**。"
new6 = old6 + """
7. **恢复后第一批派发（照此接力）**：先派 mksz948（从 12-4 起，只剩 3 篇即可全课完结），同时派 mksz920（从 10-8 起）；之后按完成率递补：mksz737（13-1）→ mksz1009（8-5，先扩写 8-4）→ mksz952（7-22）。
8. agent 提示词模板见「六·一」章节，可直接复制填占位符使用；派发规则与协调者核验也在该章节。"""
assert old6 in t, 'step6 anchor not found'
t = t.replace(old6, new6)

with io.open(p, 'w', encoding='utf-8') as f:
    f.write(t)
print('section five updated: step0 path-agnostic + step7 resume dispatch added')

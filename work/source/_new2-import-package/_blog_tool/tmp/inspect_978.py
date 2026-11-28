# -*- coding: utf-8 -*-
import sys, io, json, os

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/output/progress/_state_mksz948.json"
with open(p, 'r', encoding='utf-8') as fh:
    st = json.load(fh)

done = st['done']
for no in ('9-7', '9-8', '9-9'):
    for k, e in done.items():
        if e.get('file_name', '').startswith(no + '-') or e.get('article_title', '').startswith(no.replace('-', '-') + ' '):
            print(no, "->", json.dumps({x: e.get(x) for x in ('article_title', 'file_name', 'cjk', 'mermaid', 'code_blocks', 'finished_at')}, ensure_ascii=False))
            print("    file exists:", os.path.exists(e.get('file', '')))

print("current:", st.get('current', {}).get('lesson_no') if st.get('current') else None)

TARGET = u"X:\\学习\\AI\\done\\1-resource\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\target"
print("--- target files 9-7/9-8/9-9 ---")
for fn in sorted(os.listdir(TARGET)):
    if fn.startswith(('9-7', '9-8', '9-9')):
        print("  ", fn)

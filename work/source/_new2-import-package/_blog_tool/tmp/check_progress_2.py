# -*- coding: utf-8 -*-
import sys, io, json

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/output/progress/_state_mksz948.json"
with open(p, 'r', encoding='utf-8') as fh:
    st = json.load(fh)

done = st.get('done', {})
failed = st.get('failed', {})
print("done:", len(done), "/", st.get('total'))
print("failed:", failed)
items = sorted(done.items(), key=lambda kv: kv[1].get('finished_at', ''))
for k, e in items[-3:]:
    print(e.get('file_name'), "| cjk:", e.get('cjk'), "| mermaid:", e.get('mermaid'), "| code:", e.get('code_blocks'), "|", e.get('finished_at'))
lessons = st.get('lessons', [])
for l in lessons:
    if l.get('key') not in done:
        print("next:", l.get('lesson_no'), l.get('title'))
        break

# -*- coding: utf-8 -*-
import sys, io, json

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

p = "D:/ai/video2text/output/progress/_state_mksz948.json"
with open(p, 'r', encoding='utf-8') as fh:
    st = json.load(fh)

done = st.get('done', {})
print("done:", len(done), "/", st.get('total'), "| current:", st.get('current'), "| failed:", st.get('failed'))
for k, e in sorted(done.items(), key=lambda kv: kv[1].get('finished_at', ''))[-3:]:
    print("  last done:", e.get('file_name'), e.get('finished_at'))
for l in st.get('lessons', []):
    if l.get('key') not in done:
        print("next:", l.get('lesson_no'), l.get('title'))
        break

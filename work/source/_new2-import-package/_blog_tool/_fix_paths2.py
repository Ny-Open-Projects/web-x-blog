# -*- coding: utf-8 -*-
import io, os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blog_cli.py')
with io.open(p, encoding='utf-8') as f:
    t = f.read()
t = t.replace(r'D:\ai\video2text\output\_progress.json', os.path.join(r'<OUT_DIR>', '_progress.json'))
t = t.replace(r'D:\ai\video2text\output\progress', os.path.join(r'<OUT_DIR>', 'progress'))
t = t.replace(r'D:\ai\video2text\output\mksz', os.path.join(r'<OUT_DIR>', 'mksz'))
with io.open(p, 'w', encoding='utf-8') as f:
    f.write(t)
print('blog_cli stale refs fixed:', len([1 for line in t.splitlines() if r'D:\ai\video2text\output' in line and 'ai课程' not in line]))
# PROMPT spec: update recorded progress-file location
pp = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'PROMPT_course_to_blog.md')
with io.open(pp, encoding='utf-8') as f:
    s = f.read()
s2 = s.replace(r'D:\ai\video2text\output\_progress.json',
               os.path.join(r'D:\ai\video2text\output\ai课程', '_progress.json'))
s2 = s2.replace(r'D:\ai\video2text\output\progress', os.path.join(r'D:\ai\video2text\output\ai课程', 'progress'))
with io.open(pp, 'w', encoding='utf-8') as f:
    f.write(s2)
print('PROMPT updated:', s != s2)

# -*- coding: utf-8 -*-
import io
p = r'D:\ai\video2text\output\ai课程\HANDOFF.md'
with io.open(p, encoding='utf-8') as f:
    t = f.read()
t = t.replace(r'D:\ai\video2text\_blog_tool', '@@TOOL@@')
t = t.replace(r'D:\ai\video2text\output', r'D:\ai\video2text\output\ai课程')
t = t.replace('@@TOOL@@', r'D:\ai\video2text\output\ai课程\_blog_tool')
with io.open(p, 'w', encoding='utf-8') as f:
    f.write(t)
n1 = t.count('ai课程')
print('ai课程 mentions:', n1)
print('stale old-output refs left:', t.count(r'D:\ai\video2text\output\\') + len([1 for line in t.splitlines() if r'D:\ai\video2text\output' in line and 'ai课程' not in line]))

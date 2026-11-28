# -*- coding: utf-8 -*-
import io, os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'HANDOFF.md')
with io.open(p, encoding='utf-8') as f:
    t = f.read()
n = t.count('D:/ai/video2text/_blog_tool/blog_cli.py')
t = t.replace('D:/ai/video2text/_blog_tool/blog_cli.py',
              'D:/ai/video2text/output/ai%E8%AF%BE%E7%A8%8B/_blog_tool/blog_cli.py'
              if False else 'D:/ai/video2text/output/ai课程/_blog_tool/blog_cli.py')
with io.open(p, 'w', encoding='utf-8') as f:
    f.write(t)
left = t.count('D:/ai/video2text/_blog_tool')
print('fixed %d, remaining old forward-slash refs: %d' % (n, left))

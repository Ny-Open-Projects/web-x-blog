# -*- coding: utf-8 -*-
"""List target articles + dump a reference article (7-17) for style continuity."""
import io, os, sys, json

TDIR = u'X:\\学习\\AI\\done\\1-resource\\mksz952-Java大模型工程能力必修课，LangChain4j入门到实践\\target'
STAGE = u'D:\\ai\\video2text\\_blog_tool\\stage\\mksz952'

cmd = sys.argv[1] if len(sys.argv) > 1 else 'list'

if cmd == 'list':
    for fn in sorted(os.listdir(TDIR)):
        p = os.path.join(TDIR, fn)
        print('%8d  %s' % (os.path.getsize(p), fn))
elif cmd == 'dump':
    # match article by lesson_no prefix, e.g. "7-15"
    pre = sys.argv[2] + '-'
    for fn in sorted(os.listdir(TDIR)):
        if fn.startswith(pre):
            with io.open(os.path.join(TDIR, fn), encoding='utf-8') as f:
                sys.stdout.write(f.read())
            break
elif cmd == 'dumpstage':
    rel = sys.argv[2]
    with io.open(os.path.join(STAGE, rel), encoding='utf-8') as f:
        sys.stdout.write(f.read())

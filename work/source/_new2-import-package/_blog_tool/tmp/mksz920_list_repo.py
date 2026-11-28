# -*- coding: utf-8 -*-
"""List py files in course repo root with line counts."""
import io
import os
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

ROOT = u"X:/\u5b66\u4e60/AI/done/1/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/code/unzip-target/RAG_erag-master"
for dirpath, dirnames, filenames in os.walk(ROOT):
    if u"assets" in dirpath:
        continue
    rel = os.path.relpath(dirpath, ROOT)
    for fn in sorted(filenames):
        p = os.path.join(dirpath, fn)
        n = 0
        if fn.endswith(u".py"):
            try:
                n = len(io.open(p, u"r", encoding=u"utf-8", errors=u"replace").read().splitlines())
            except Exception as e:
                n = -1
        print(u"{}/{}  {} lines".format(rel, fn, n))

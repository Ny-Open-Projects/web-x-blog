# -*- coding: utf-8 -*-
import os, sys
root = u"X:/\u5b66\u4e60/AI/done/1/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/code/unzip-target/RAG_erag-master"
for dirpath, dirnames, filenames in os.walk(root):
    depth = dirpath[len(root):].count(os.sep)
    if depth > 2:
        dirnames[:] = []
        continue
    rel = os.path.relpath(dirpath, root)
    print("DIR " + rel)
    for f in filenames:
        if depth <= 2:
            print("   " + f)

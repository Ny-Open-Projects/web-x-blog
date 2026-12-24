# -*- coding: utf-8 -*-
"""Count CJK for lesson 9-12 article (find file by prefix)."""
import io
import os
import re
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

TARGET_DIR = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target"
PREFIX = u"9-12-"
found = None
for fn in os.listdir(TARGET_DIR):
    if fn.startswith(PREFIX):
        found = os.path.join(TARGET_DIR, fn)
        break
if not found:
    print("not found")
    sys.exit(1)
t = io.open(found, u"r", encoding=u"utf-8").read()
cjk = re.findall(u"[\u4e00-\u9fff]", t)
print(u"file:", fn)
print(u"cjk:", len(cjk))
print(u"mermaid blocks:", t.count(u"```mermaid"))

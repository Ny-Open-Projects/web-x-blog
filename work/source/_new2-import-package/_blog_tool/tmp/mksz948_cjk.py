# -*- coding: utf-8 -*-
"""Count CJK chars in a UTF-8 file; argv[1]=path. Prints ASCII-safe count."""
import sys, io, re

path = sys.argv[1]
with io.open(path, "r", encoding="utf-8") as f:
    text = f.read()
cjk = re.findall(u"[\u4e00-\u9fff]", text)
print("CJK %d FILE_BYTES %d" % (len(cjk), len(text.encode("utf-8"))))

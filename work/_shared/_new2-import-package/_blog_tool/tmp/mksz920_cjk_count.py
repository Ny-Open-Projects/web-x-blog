# -*- coding: utf-8 -*-
"""Count CJK chars in a markdown file."""
import io
import re
import sys

path = sys.argv[1]
text = io.open(path, encoding="utf-8").read()
cjk = re.findall(u"[\u4e00-\u9fff]", text)
print("cjk:", len(cjk))

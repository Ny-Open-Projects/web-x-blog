import io
import re
import sys

path = sys.argv[1]
with io.open(path, "r", encoding="utf-8") as f:
    text = f.read()
cjk = re.findall(u"[\u4e00-\u9fff]", text)
print("cjk=%d" % len(cjk))

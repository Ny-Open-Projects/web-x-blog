# -*- coding: utf-8 -*-
"""Count CJK for lesson 9-5 article."""
import io
import subprocess
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

TARGET = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target/9-5-\u591a\u7d22\u5f15\u589e\u5f3a\uff1a\u540c\u4e00\u4efd\u6587\u6863\uff0c\u4e09\u526f\u9762\u5b54.md"
out = subprocess.check_output([sys.executable, u"-I", u"D:/ai/video2text/_blog_tool/tmp/mksz920_count_cjk.py", TARGET])
print(out.decode(u"utf-8", u"replace").rstrip())

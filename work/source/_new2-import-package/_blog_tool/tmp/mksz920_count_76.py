# -*- coding: utf-8 -*-
"""Count CJK for lesson 7-6 article."""
import io
import subprocess
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

TARGET = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target/7-6-\u7b2c7\u7ae0\u6536\u5b98\uff1a\u4e3a\u4ec0\u4e48\u53ebbaseline\u2014\u2014AI\u5e94\u7528\u5f00\u53d1\u7684\u601d\u7ef4\u8f6c\u53d8.md"
out = subprocess.check_output([sys.executable, u"-I", u"D:/ai/video2text/_blog_tool/tmp/mksz920_count_cjk.py", TARGET])
print(out.decode(u"utf-8", u"replace").rstrip())

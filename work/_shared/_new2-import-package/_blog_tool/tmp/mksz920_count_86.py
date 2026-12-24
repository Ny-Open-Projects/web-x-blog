# -*- coding: utf-8 -*-
"""Count CJK for lesson 8-6 article."""
import io
import subprocess
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

TARGET = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target/8-6-\u7b2c8\u7ae0\u603b\u7ed3\uff1a\u8bc4\u4f30\u4f53\u7cfb\u8ba9RAG\u4f18\u5316\u4ece\u76f2\u6539\u53d8\u6210\u9776\u5411\u63d0\u5347.md"
out = subprocess.check_output([sys.executable, u"-I", u"D:/ai/video2text/_blog_tool/tmp/mksz920_count_cjk.py", TARGET])
print(out.decode(u"utf-8", u"replace").rstrip())

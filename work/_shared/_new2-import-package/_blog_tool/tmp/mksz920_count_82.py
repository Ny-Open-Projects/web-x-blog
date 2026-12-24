# -*- coding: utf-8 -*-
"""Count CJK for lesson 8-2 article."""
import io
import subprocess
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

TARGET = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target/8-2-RAG\u8bc4\u4f30\u4e09\u5927\u6807\u51c6\uff1a\u4e0a\u4e0b\u6587\u76f8\u5173\u6027\u3001\u5fe0\u5b9e\u6027\u4e0e\u7b54\u6848\u76f8\u5173\u6027.md"
out = subprocess.check_output([sys.executable, u"-I", u"D:/ai/video2text/_blog_tool/tmp/mksz920_count_cjk.py", TARGET])
print(out.decode(u"utf-8", u"replace").rstrip())

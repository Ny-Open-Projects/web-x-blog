# -*- coding: utf-8 -*-
"""Count CJK for lesson 8-3 article."""
import io
import subprocess
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

TARGET = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target/8-3-RAG\u8bc4\u4f30\u4e09\u5927\u6b65\u9aa4\uff1a\u6570\u636e\u96c6\u3001\u6307\u6807\u4e0e\u6267\u884c.md"
out = subprocess.check_output([sys.executable, u"-I", u"D:/ai/video2text/_blog_tool/tmp/mksz920_count_cjk.py", TARGET])
print(out.decode(u"utf-8", u"replace").rstrip())

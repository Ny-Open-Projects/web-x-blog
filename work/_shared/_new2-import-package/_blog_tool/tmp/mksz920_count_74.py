# -*- coding: utf-8 -*-
"""Count CJK for lesson 7-4 article."""
import io
import subprocess
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

TARGET = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target/7-4-RAG\u5e94\u7528\u67b6\u6784\u8bbe\u8ba1\uff1a\u77e5\u8bc6\u5e93\u6784\u5efa\u4e0e\u95ee\u7b54\u68c0\u7d22\u4e24\u6761\u6d41\u6c34\u7ebf.md"
out = subprocess.check_output([sys.executable, u"-I", u"D:/ai/video2text/_blog_tool/tmp/mksz920_count_cjk.py", TARGET])
print(out.decode(u"utf-8", u"replace").rstrip())

# -*- coding: utf-8 -*-
"""Count CJK for lesson 9-2 article."""
import io
import subprocess
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

TARGET = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target/9-2-\u4e00\u56fe\u770b\u61c2RAG\u8fdb\u5316\u4e4b\u8def\uff1a\u4ece\u6734\u7d20RAG\u5230\u6a21\u5757\u5316RAG.md"
out = subprocess.check_output([sys.executable, u"-I", u"D:/ai/video2text/_blog_tool/tmp/mksz920_count_cjk.py", TARGET])
print(out.decode(u"utf-8", u"replace").rstrip())

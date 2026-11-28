# -*- coding: utf-8 -*-
"""Count CJK for lesson 7-3 article."""
import io
import subprocess
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=u"utf-8", errors=u"replace")

TARGET = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target/7-3-\u5236\u5ea6\u95ee\u7b54\u52a9\u624b\u6280\u672f\u9009\u578b\uff1a\u516d\u4ef6\u5de5\u5177\u4e0e\u9009\u578b\u903b\u8f91.md"
out = subprocess.check_output([sys.executable, u"-I", u"D:/ai/video2text/_blog_tool/tmp/mksz920_count_cjk.py", TARGET])
print(out.decode(u"utf-8", u"replace").rstrip())

# -*- coding: utf-8 -*-
"""Verify chapter-5 articles exist in target dir and count CJK chars."""
import io
import os
import sys
import re

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

TARGET = u"X:/\u5b66\u4e60/AI/done/1-resource/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/target"
PAT = re.compile(u"^(\u0036-5-|\u0036-6-|\u0036-7-)")  # this batch: 6-5 / 6-6 / 6-7

cjk = re.compile(u"[\u4e00-\u9fff]")
for fn in sorted(os.listdir(TARGET)):
    if not PAT.match(fn):
        continue
    with open(os.path.join(TARGET, fn), "r", encoding="utf-8") as f:
        text = f.read()
    n_cjk = len(cjk.findall(text))
    n_mer = text.count("```mermaid")
    n_code = text.count("```") // 2
    size = os.path.getsize(os.path.join(TARGET, fn))
    print("%s  bytes=%d cjk=%d mermaid=%d fenced_blocks=%d" % (fn, size, n_cjk, n_mer, n_code))

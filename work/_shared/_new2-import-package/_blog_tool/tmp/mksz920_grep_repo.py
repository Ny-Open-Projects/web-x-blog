# -*- coding: utf-8 -*-
"""Grep the course repo for tech-stack related keywords (lesson 7-3 facts)."""
import io
import os
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

ROOT = u"X:/\u5b66\u4e60/AI/done/1/mksz920-RAG\u5168\u6808\u6280\u672f\u4ece\u57fa\u7840\u5230\u7cbe\u901a \uff0c\u6253\u9020\u9ad8\u7cbe\u51c6AI\u5e94\u7528/code/unzip-target/RAG_erag-master"
KEYS = [u"chunk_size", u"bge-m3", u"embedding", u"chroma", u"qwen", u"gradio", u"deepdoc", u"langchain", u"1024"]

for dirpath, dirnames, filenames in os.walk(ROOT):
    if "assets" in dirpath:
        continue
    for fn in filenames:
        if not fn.endswith((".py", ".md", ".txt", ".yaml", ".yml")):
            continue
        p = os.path.join(dirpath, fn)
        with io.open(p, "r", encoding="utf-8", errors="replace") as f:
            for i, line in enumerate(f, 1):
                low = line.lower()
                for k in KEYS:
                    if k in low:
                        print("%s:%d: %s" % (fn, i, line.rstrip()[:170]))
                        break

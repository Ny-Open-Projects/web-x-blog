# -*- coding: ascii -*-
import os

SRC = "D:/ai/video2text/_blog_tool/stage/mksz952/langchain4j_code/langchain4j/src"
OUT = "D:/ai/video2text/_blog_tool/tmp/mksz952_src_listing.txt"

with open(OUT, "w", encoding="utf-8") as f:
    for dirpath, dirnames, filenames in os.walk(SRC):
        rel = os.path.relpath(dirpath, SRC)
        indent = "  " * (0 if rel == "." else rel.count(os.sep) + 1)
        if rel != ".":
            f.write(indent + "[D] " + os.path.basename(dirpath) + "\n")
        for fn in sorted(filenames):
            f.write(indent + "    " + fn + "\n")
print("OK")

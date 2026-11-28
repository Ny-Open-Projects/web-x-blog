# -*- coding: ascii -*-
# List the mksz952 course code root (Chinese path built via unicode escapes,
# so this script file itself stays pure ASCII).
import os

ROOT = "X:/" + "\u5b66\u4e60" + "/AI/done/1/mksz952-Java" \
     + "\u5927\u6a21\u578b\u5de5\u7a0b\u80fd\u529b\u5fc5\u4fee\u8bfe\uff0c" \
     + "LangChain4j" + "\u5165\u95e8\u5230\u5b9e\u8df5" + "/code"

OUT = "D:/ai/video2text/_blog_tool/tmp/mksz952_code_listing.txt"

lines = []
if not os.path.isdir(ROOT):
    lines.append("MISSING ROOT: " + repr(ROOT))
else:
    for dirpath, dirnames, filenames in os.walk(ROOT):
        rel = os.path.relpath(dirpath, ROOT)
        depth = 0 if rel == "." else rel.count(os.sep) + 1
        if depth > 3:
            dirnames[:] = []
            continue
        indent = "  " * depth
        lines.append(indent + "[D] " + os.path.basename(dirpath) if rel != "." else "[ROOT] " + ROOT)
        for fn in sorted(filenames):
            lines.append(indent + "    " + fn)
    lines.append("")
    lines.append("TOTAL entries: %d" % len(lines))

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))
print("WROTE " + OUT + " lines=" + str(len(lines)))

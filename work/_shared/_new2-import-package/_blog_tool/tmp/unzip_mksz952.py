# -*- coding: ascii -*-
import os, zipfile, sys

ROOT = "X:/" + "\u5b66\u4e60" + "/AI/done/1/mksz952-Java" \
     + "\u5927\u6a21\u578b\u5de5\u7a0b\u80fd\u529b\u5fc5\u4fee\u8bfe\uff0c" \
     + "LangChain4j" + "\u5165\u95e8\u5230\u5b9e\u8df5" + "/code/unzip-target" \
     + "/\u8bfe\u4ef6\u4ee3\u7801/\u4ee3\u7801/langchain4j.zip"

DEST = "D:/ai/video2text/_blog_tool/stage/mksz952/langchain4j_code"

os.makedirs(DEST, exist_ok=True)
with zipfile.ZipFile(ROOT) as z:
    names = z.namelist()
    for info in z.infolist():
        name = info.filename
        # zip entries created on Windows may use gbk for Chinese names; try fix
        if info.flag_bits & 0x800:
            fixed = name
        else:
            try:
                fixed = name.encode("cp437").decode("gbk")
            except Exception:
                fixed = name
        target = os.path.join(DEST, *fixed.split("/"))
        if info.is_dir() or fixed.endswith("/"):
            os.makedirs(target, exist_ok=True)
            continue
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with z.open(info) as src, open(target, "wb") as dst:
            dst.write(src.read())

with open("D:/ai/video2text/_blog_tool/tmp/mksz952_zip_listing.txt", "w", encoding="utf-8") as f:
    for dirpath, dirnames, filenames in os.walk(DEST):
        rel = os.path.relpath(dirpath, DEST)
        depth = 0 if rel == "." else rel.count(os.sep) + 1
        if depth > 4:
            dirnames[:] = []
            continue
        indent = "  " * depth
        if rel != ".":
            f.write(indent + "[D] " + os.path.basename(dirpath) + "\n")
        else:
            f.write("[ROOT] " + DEST + "\n")
        for fn in sorted(filenames):
            f.write(indent + "    " + fn + "\n")
print("OK entries=" + str(len(names)))

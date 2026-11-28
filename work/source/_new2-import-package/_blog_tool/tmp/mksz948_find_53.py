# -*- coding: utf-8 -*-
import os, shutil, io

root = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code"
outdir = u"D:\\ai\\video2text\\_blog_tool\\tmp\\mksz948_53"
if not os.path.isdir(outdir):
    os.makedirs(outdir)

found = []
for dirpath, dirnames, filenames in os.walk(root):
    for fn in filenames:
        low = fn.lower()
        if low in ("pom.xml",) or "service" in low or "aspect" in low or "controller" in low or "application" in low or low.endswith(".yml"):
            src = os.path.join(dirpath, fn)
            rel = os.path.relpath(src, root)
            found.append(rel)
            dst = os.path.join(outdir, fn if not fn.lower()=="pom.xml" else "pom.xml")
            i = 0
            base, ext = os.path.splitext(dst)
            while os.path.exists(dst):
                i += 1
                dst = base + "_" + str(i) + ext
            shutil.copyfile(src, dst)
            with io.open(dst + ".src.txt", "w", encoding="utf-8") as f:
                f.write(src)

with io.open(os.path.join(outdir, "_index.txt"), "w", encoding="utf-8") as f:
    f.write("\n".join(found))
print("OK", len(found))

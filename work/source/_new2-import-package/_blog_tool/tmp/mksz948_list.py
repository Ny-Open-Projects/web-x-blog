# -*- coding: utf-8 -*-
import os, sys
sys.stdout.reconfigure(encoding='utf-8')

CODE_ROOT = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code"

mode = sys.argv[1] if len(sys.argv) > 1 else "tree"

if mode == "tree":
    for dirpath, dirnames, filenames in os.walk(CODE_ROOT):
        rel = os.path.relpath(dirpath, CODE_ROOT)
        # skip heavy dirs
        parts = rel.split(os.sep)
        skip = False
        for p in parts:
            if p in ("target", "node_modules", ".git", ".idea"):
                skip = True
        if skip:
            dirnames[:] = []
            continue
        for f in filenames:
            print(os.path.join(rel, f).replace("\\", "/"))
elif mode == "find":
    kw = sys.argv[2].lower()
    for dirpath, dirnames, filenames in os.walk(CODE_ROOT):
        rel = os.path.relpath(dirpath, CODE_ROOT)
        for f in filenames:
            if kw in f.lower():
                print(os.path.join(rel, f).replace("\\", "/"))
elif mode == "cat":
    # print file content with utf-8, path relative
    rel = sys.argv[2]
    p = os.path.join(CODE_ROOT, rel.replace("/", os.sep))
    with open(p, "r", encoding="utf-8", errors="replace") as fh:
        print(fh.read())
elif mode == "ls":
    rel = sys.argv[2]
    p = os.path.join(CODE_ROOT, rel.replace("/", os.sep))
    for name in sorted(os.listdir(p)):
        full = os.path.join(p, name)
        tag = "D" if os.path.isdir(full) else "F"
        print(tag + " " + name)
elif mode == "findtext":
    kw = sys.argv[2]
    for dirpath, dirnames, filenames in os.walk(CODE_ROOT):
        for f in filenames:
            if f.endswith((".java", ".xml", ".yml", ".yaml", ".properties")):
                p = os.path.join(dirpath, f)
                try:
                    with open(p, "r", encoding="utf-8", errors="ignore") as fh:
                        txt = fh.read()
                    if kw in txt:
                        print(os.path.relpath(p, CODE_ROOT).replace("\\", "/"))
                except Exception:
                    pass

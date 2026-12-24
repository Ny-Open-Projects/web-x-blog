# -*- coding: utf-8 -*-
import io, sys, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
ROOT = os.path.join("X:\\", "\u5b66\u4e60", "AI", "done", "1",
                    "mksz948-LLM\u5927\u6a21\u578b\u667a\u80fd\u5f15\u64ce\u5b9e\u6218--SpringAI+RAG+MCP+\u5b9e\u65f6\u641c\u7d22\uff0813\u7ae0\u5b8c\u7ed3\uff09",
                    "code")
for dirpath, dirnames, filenames in os.walk(ROOT):
    depth = dirpath[len(ROOT):].count(os.sep)
    if depth > 3:
        dirnames[:] = []
        continue
    rel = os.path.relpath(dirpath, ROOT)
    print("DIR:", rel)
    for f in filenames:
        print("   ", f)

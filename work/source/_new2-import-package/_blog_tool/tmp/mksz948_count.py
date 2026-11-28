# -*- coding: utf-8 -*-
import re, io, sys, os
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
ROOT = os.path.join("X:\\", "\u5b66\u4e60", "AI", "done", "1-resource",
                    "mksz948-LLM\u5927\u6a21\u578b\u667a\u80fd\u5f15\u64ce\u5b9e\u6218--SpringAI+RAG+MCP+\u5b9e\u65f6\u641c\u7d22\uff0813\u7ae0\u5b8c\u7ed3\uff09",
                    "target")
targets = sys.argv[1].split(";") if len(sys.argv) > 1 else sorted(os.listdir(ROOT))
for name in targets:
    p = os.path.join(ROOT, name)
    s = open(p, encoding="utf-8").read()
    cjk = len(re.findall(r"[\u4e00-\u9fff]", s))
    mm = len(re.findall(r"```mermaid", s))
    fences = len(re.findall(r"^```", s, flags=re.M))
    print(os.path.basename(p), "| cjk", cjk, "| mermaid", mm, "| codeblocks", fences // 2)

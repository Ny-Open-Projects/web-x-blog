# -*- coding: utf-8 -*-
"""Dump real course repo mcp-server module sources into UTF-8 report."""
import os, io

ROOT = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code\\unzip-target\\springai-mcp-rag-dev\\SpringAI-MCP-RAG-Dev\\mcp-server"
OUT = u"D:\\ai\\video2text\\_blog_tool\\tmp\\mksz948_98_repo_dump.txt"

lines = []

def walk(root, depth):
    try:
        entries = sorted(os.listdir(root))
    except Exception as e:
        lines.append(u"[ERR] %s : %r" % (root, e))
        return
    for name in entries:
        full = os.path.join(root, name)
        if os.path.isdir(full):
            lines.append(u"[DIR] %s" % name)
            if name.lower() in ("target", ".idea"):
                continue
            walk(full, depth + 1)
        else:
            lines.append(u"[FILE] %s" % full)
            if name.lower().endswith((".java", ".yml", ".yaml", ".json", ".xml", ".properties")):
                try:
                    with io.open(full, "r", encoding="utf-8", errors="replace") as f:
                        content = f.read()
                except Exception as e:
                    content = u"[READ ERR] %r" % e
                lines.append(u"----- BEGIN %s -----" % name)
                lines.append(content)
                lines.append(u"----- END %s -----" % name)

lines.append(u"=== mcp-server module ===")
walk(ROOT, 0)

with io.open(OUT, "w", encoding="utf-8") as f:
    f.write(u"\n".join(lines))
print("OK")

# -*- coding: utf-8 -*-
import os, sys, io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

SRC = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code\\unzip-target\\springai-mcp-rag-dev"

def tree(root, depth=0, max_depth=6):
    if depth > max_depth:
        return
    try:
        items = os.listdir(root)
    except Exception as e:
        print("ERR", root, e)
        return
    for it in sorted(items):
        if it in ('target', '.git', '.idea', 'node_modules'):
            continue
        p = os.path.join(root, it)
        if os.path.isdir(p):
            print("  " * depth + it + "/")
            tree(p, depth + 1, max_depth)
        else:
            print("  " * depth + it)

tree(SRC, 0, 6)

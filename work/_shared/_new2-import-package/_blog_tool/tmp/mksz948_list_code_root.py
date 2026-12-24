# -*- coding: utf-8 -*-
import os, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = u"X:\\学习\\AI\\done\\1\\mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）\\code"

def walk(root, depth=0, maxdepth=3):
    if depth > maxdepth:
        return
    try:
        entries = sorted(os.listdir(root))
    except Exception as e:
        print("  " * depth + "[ERR] " + str(e))
        return
    for name in entries:
        path = os.path.join(root, name)
        if os.path.isdir(path):
            print("  " * depth + "[D] " + name)
            walk(path, depth + 1, maxdepth)
        else:
            if depth >= 2:
                continue
            print("  " * depth + "[F] " + name)

if __name__ == "__main__":
    print("EXISTS:", os.path.isdir(ROOT))
    walk(ROOT)

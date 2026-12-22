"""27 号课题库（work/27.py-interview-3000/target）审核工具的公共部分。

用法：其它脚本 `sys.path.insert(0, 本目录)` 后 `from common import ...`。
卡片结构：front-matter → ### Qxxxx · 标题 → **问**： → **答**： → ```python 代码块 →
**追问** → ## 背诵要点 → ## 复盘追问，部分卡有 ```mermaid 图。
"""
import glob
import os
import re

ROOT = "/Users/Wang/Code/github/web-x-blog/work/27.py-interview-3000/target"
STATE = "/Users/Wang/Code/github/web-x-blog/ai/memory/py27-audit"
PY = "/usr/local/bin/python3"


def all_cards():
    """题库全部卡片，按路径字符串排序（目录序 01..07，目录内按文件名序）。"""
    return sorted(glob.glob(f"{ROOT}/0[1-7]-*/*.md"))


def card_path(qid):
    """按编号找卡片，必须恰好一张。"""
    fs = glob.glob(f"{ROOT}/0[1-7]-*/{qid}-*.md")
    assert len(fs) == 1, (qid, fs)
    return fs[0]


def qid_of(path):
    return re.match(r"[QA]\d+", os.path.basename(path)).group(0)


def rel(path):
    return os.path.relpath(path, ROOT)


def extract_blocks(text):
    """抽出全部围栏代码块，返回 [(语言, 代码)]；代码不含围栏行本身。"""
    blocks, lang, buf = [], None, []
    for line in text.split("\n"):
        if buf or lang is not None:
            if line.startswith("```"):
                blocks.append((lang, "\n".join(buf)))
                lang, buf = None, []
            else:
                buf.append(line)
        elif line.startswith("```"):
            lang = line[3:].strip() or "text"
    return blocks


def python_block(path):
    """卡片的主 python 代码块（取第一个）。"""
    for lang, code in extract_blocks(open(path, encoding="utf-8").read()):
        if lang == "python":
            return code
    raise ValueError("没有 python 代码块: " + path)


def load(rel_glob):
    """按通配符读卡片原文，通配符相对题库根（如 03-*/Q123-*.md）。"""
    fs = glob.glob(f"{ROOT}/{rel_glob}")
    assert len(fs) == 1, (rel_glob, fs)
    return fs[0], open(fs[0], encoding="utf-8").read()


def save(path, text):
    open(path, "w", encoding="utf-8").write(text)

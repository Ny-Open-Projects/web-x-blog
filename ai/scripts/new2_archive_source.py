#!/usr/bin/env python3
"""Phase 2 归档：桌面包 5 门课成品原件 + 共享包 → work/source/，逐文件 sha256 对账后只读锁。

- source/15..18.<原课程名>/  ← 各课 target/*.md + progress/_state_<id>.json
- source/37.mksz1009-.../   ← mksz1009（新课）
- source/_new2-import-package/ ← _blog_tool、progress/、HANDOFF.md、PROMPT_course_to_blog.md、_progress.json
校验基准：ai/memory/new2-baseline/sha256-<id>.txt
"""
import hashlib
import json
import os
import shutil
import sys

PKG = "/Users/Wang/Desktop/new2/ai课程"
SRC = "/Users/Wang/Code/github/web-x-blog/work/source"
BASE = "/Users/Wang/Code/github/web-x-blog/ai/memory/new2-baseline"

COURSE_DIRS = {
    "mksz737": "15.mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]",
    "mksz920": "16.mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用",
    "mksz948": "17.mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）",
    "mksz952": "18.mksz952-Java大模型工程能力必修课，LangChain4j入门到实践",
    "mksz1009": "37.mksz1009-AI时代首选数据库-PostgreSQL入门到进阶实战",
}


def sha256(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


def import_course(cid, dst_name):
    src_tdir = os.path.join(PKG, cid, "target")
    dst = os.path.join(SRC, dst_name)
    if os.path.exists(dst):
        print(f"  {cid}: 目标已存在，跳过拷贝（{dst}）")
    else:
        os.makedirs(dst)
        for f in sorted(os.listdir(src_tdir)):
            if f.endswith(".md"):
                shutil.copy2(os.path.join(src_tdir, f), os.path.join(dst, f))
        shutil.copy2(os.path.join(PKG, "progress", f"_state_{cid}.json"),
                     os.path.join(dst, f"_state_{cid}.json"))

    # 对账
    baseline = {}
    for line in open(os.path.join(BASE, f"sha256-{cid}.txt"), encoding="utf-8"):
        h, name = line.split("  ", 1)
        baseline[name.strip()] = h
    copied = {f for f in os.listdir(dst) if f.endswith(".md")}
    miss = sorted(set(baseline) - copied)
    extra = sorted(copied - set(baseline))
    bad = [f for f, h in baseline.items() if f in copied and sha256(os.path.join(dst, f)) != h]
    ok = not miss and not extra and not bad
    print(f"  {cid}: {dst_name} 基线 {len(baseline)} / 归档 {len(copied)} / "
          f"缺 {len(miss)} 多 {len(extra)} 哈希不符 {len(bad)} -> {'OK' if ok else 'FAIL'}")
    return ok


def import_shared():
    dst = os.path.join(SRC, "_new2-import-package")
    if not os.path.exists(dst):
        os.makedirs(dst)
        shutil.copytree(os.path.join(PKG, "_blog_tool"), os.path.join(dst, "_blog_tool"))
        shutil.copytree(os.path.join(PKG, "progress"), os.path.join(dst, "progress"))
        for f in ["HANDOFF.md", "PROMPT_course_to_blog.md", "_progress.json"]:
            shutil.copy2(os.path.join(PKG, f), os.path.join(dst, f))
    n = sum(len(fs) for _, _, fs in os.walk(dst))
    print(f"  共享包: {dst} 文件数 {n} -> OK")
    return True


def lock_readonly(root):
    for dirpath, dirnames, filenames in os.walk(root):
        for d in dirnames:
            os.chmod(os.path.join(dirpath, d), 0o555)
        for f in filenames:
            os.chmod(os.path.join(dirpath, f), 0o444)
    os.chmod(root, 0o555)


all_ok = True
for cid, name in COURSE_DIRS.items():
    all_ok &= import_course(cid, name)
all_ok &= import_shared()

if "--lock" in sys.argv:
    if all_ok:
        for name in list(COURSE_DIRS.values()) + ["_new2-import-package"]:
            lock_readonly(os.path.join(SRC, name))
        print("只读锁已加（chmod a-w / 目录 a-w）")
    else:
        print("对账有 FAIL，未加锁")
        sys.exit(1)
sys.exit(0 if all_ok else 1)

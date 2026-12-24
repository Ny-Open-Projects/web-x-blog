#!/usr/bin/env python3
"""从现有成品 target/ 提取真实代码围栏，作为重写 blog 的唯一代码来源。

硬原则：绝不编造代码。写 blog 时用到的每个代码块必须来自本脚本导出的
"代码账本" ledger，且能在仓库源码中逐字/近似匹配到。

用法：
  python3 ai_agent_extract_code.py --lesson 5-1-7          # 查看某讲代码账本
  python3 ai_agent_extract_code.py --dump-ledger <out.json>  # 导出全库账本
  python3 ai_agent_extract_code.py --verify <blog.md> <res.json>  # 校验blog代码块均在账本
"""
import argparse
import hashlib
import json
import os
import re
from collections import defaultdict

ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
TARGET = os.path.join(ROOT, "target")
MP4MAP = os.path.join(ROOT, "graph", "mp4_blog_map.json")

FENCE = re.compile(r"```(\w*)\n(.*?)```", re.S)
CODE_LANGS = {"python", "py", "go", "bash", "javascript", "typescript",
              "ts", "java", "yaml", "json", "sql", "javascript"}


def norm(s):
    """归一化：去首尾空行、统一 CRLF、压缩行尾空白。"""
    lines = [l.rstrip() for l in s.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines)


def sha(s):
    return hashlib.sha256(norm(s).encode("utf-8")).hexdigest()[:16]


def load_map():
    return json.load(open(MP4MAP, encoding="utf-8"))


def extract_blog(path):
    """返回该成品 md 的代码块列表（仅代码语言）。"""
    text = open(path, encoding="utf-8").read()
    out = []
    for i, m in enumerate(FENCE.finditer(text)):
        lang, code = m.group(1).lower(), m.group(2)
        if lang in CODE_LANGS and norm(code):
            out.append({
                "idx": i,
                "lang": lang,
                "code": norm(code),
                "sha": sha(code),
                "lines": len(norm(code).split("\n")),
            })
    return out


def build_ledger():
    mp = load_map()
    ledger = {}
    for rec in mp:
        lid = rec["lesson_id"]
        blog = os.path.join(ROOT, "target", rec["blog"])
        if not os.path.exists(blog):
            continue
        blocks = extract_blog(blog)
        ledger[lid] = {
            "blog": rec["blog"],
            "audio_md": rec.get("audio_md", ""),
            "video_md": rec.get("video_md", ""),
            "blocks": blocks,
        }
    return ledger


def show_lesson(ledger, lid):
    rec = ledger.get(lid)
    if not rec:
        print("讲次不存在或无代码块:", lid)
        return
    print(f"讲次 {lid}  成品: {rec['blog']}")
    print(f"代码块 {len(rec['blocks'])} 个")
    for b in rec["blocks"]:
        print(f"\n----- [{b['idx']}] {b['lang']} sha={b['sha']} lines={b['lines']} -----")
        print(b["code"])


def verify(blog_path, ledger):
    blocks = extract_blog(blog_path)
    all_sha = {b["sha"] for rec in ledger.values() for b in rec["blocks"]}
    bad = []
    for b in blocks:
        # 完整代码块须命中账本；允许片段是账本某块的连续子串
        ok = b["sha"] in all_sha
        if not ok:
            for rec in ledger.values():
                for src in rec["blocks"]:
                    if src["lang"] == b["lang"] and b["code"] in src["code"]:
                        ok = True
                        break
                if ok:
                    break
        if not ok:
            bad.append(b)
    print(f"校验 {blog_path}: {len(blocks)} 个代码块，"
          f"命中账本 {len(blocks)-len(bad)}，疑似编造 {len(bad)}")
    for b in bad:
        print(f"  [疑似编造] idx={b['idx']} lang={b['lang']} sha={b['sha']}")
        print("\n".join("    " + l for l in b["code"].split("\n")[:8]))
    return len(bad) == 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lesson")
    ap.add_argument("--dump-ledger")
    ap.add_argument("--verify", nargs=2, metavar=("BLOG", "LEDGER_JSON"))
    args = ap.parse_args()

    if args.verify:
        ledger = json.load(open(args.verify[1], encoding="utf-8"))
        return 0 if verify(args.verify[0], ledger) else 1

    ledger = build_ledger()
    if args.dump_ledger:
        with open(args.dump_ledger, "w", encoding="utf-8") as f:
            json.dump(ledger, f, ensure_ascii=False, indent=1)
        n = sum(len(r["blocks"]) for r in ledger.values())
        print(f"[OK] 账本写入 {args.dump_ledger}: {len(ledger)} 讲 / {n} 代码块")
    if args.lesson:
        show_lesson(ledger, args.lesson)
    if not args.dump_ledger and not args.lesson:
        print(f"讲次 {len(ledger)}，代码块 {sum(len(r['blocks']) for r in ledger.values())}。"
              f"用 --lesson 或 --dump-ledger 查看/导出。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

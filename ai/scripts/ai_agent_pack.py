#!/usr/bin/env python3
"""把一个讲次的重写素材打包成单文件：口播稿 + 画面稿 + 账本代码块。

纯读取整理，不生成任何代码。输出供人工重写时一次读全。

用法：
  python3 ai_agent_pack.py 5-1-2
  python3 ai_agent_pack.py 5-1-2 5-1-3 --out-dir /tmp/packs
"""
import argparse
import json
import os
import re
from collections import defaultdict

ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
MP4MAP = os.path.join(ROOT, "graph", "mp4_blog_map.json")
LEDGER = os.path.join(ROOT, "graph", "code_ledger.json")
AUDIO = os.path.join(ROOT, "source", "audio")
VIDEO = os.path.join(ROOT, "source", "video")
AIAGENT02 = "/Users/Wang/Documents/面试/磁盘自带软件/AI-Agent02"


def build_aiagent02_index():
    """讲次号 -> AI-Agent02 里的原始转写文件（txt/md/docx 路径）。"""
    idx = defaultdict(list)
    pat = re.compile(r"^(\d+-\d+-\d+)")
    for dirpath, dirnames, filenames in os.walk(AIAGENT02):
        dirnames[:] = [d for d in dirnames if not d.startswith(".")]
        for name in filenames:
            if name.startswith("."):
                continue
            m = pat.match(name)
            if m:
                idx[m.group(1)].append(os.path.join(dirpath, name))
    return idx


def norm(s):
    return s.replace("\r\n", "\n").replace("\r", "\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("lessons", nargs="+")
    ap.add_argument("--out-dir", default="/tmp/ai_agent_packs")
    args = ap.parse_args()

    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    ai02 = build_aiagent02_index()
    os.makedirs(args.out_dir, exist_ok=True)

    for lid in args.lessons:
        rec = mp.get(lid)
        if not rec:
            print(f"[跳过] {lid} 无映射")
            continue
        parts = [f"# 素材包 {lid}", ""]
        parts.append(f"讲次: {lid}")
        parts.append(f"成品: {rec['blog']}")
        parts.append("")

        # 口播稿
        apath = os.path.join(ROOT, rec["audio_md"]) if rec.get("audio_md") else ""
        parts.append("## 口播稿（audio）")
        if apath and os.path.exists(apath):
            parts.append(norm(open(apath, encoding="utf-8").read()))
        else:
            parts.append("（无）")
        parts.append("")

        # 画面稿
        vpath = os.path.join(ROOT, rec["video_md"]) if rec.get("video_md") else ""
        parts.append("## 画面稿（video）")
        if vpath and os.path.exists(vpath):
            parts.append(norm(open(vpath, encoding="utf-8").read()))
        else:
            parts.append("（无）")
        parts.append("")

        # AI-Agent02 原始转写（交叉校验素材）
        parts.append("## AI-Agent02 原始转写（交叉校验，术语有噪）")
        a02files = ai02.get(lid, [])
        if a02files:
            for p in a02files:
                if p.lower().endswith((".txt", ".md")):
                    parts.append(f"### 文件: {os.path.basename(p)}")
                    parts.append(norm(open(p, encoding="utf-8", errors="replace").read()))
        else:
            parts.append("（无）")
        parts.append("")

        # 账本代码块（唯一合法代码来源）
        parts.append("## 账本代码块（唯一合法代码来源，原样使用，禁止改写）")
        blocks = ledger.get(lid, {}).get("blocks", [])
        if not blocks:
            parts.append("（本篇无代码块——不要添加代码）")
        for b in blocks:
            parts.append(f"### 块 idx={b['idx']} lang={b['lang']} sha={b['sha']}")
            parts.append("```" + b["lang"])
            parts.append(b["code"])
            parts.append("```")
            parts.append("")

        out = os.path.join(args.out_dir, f"{lid}.md")
        open(out, "w", encoding="utf-8").write("\n".join(parts))
        size = os.path.getsize(out)
        print(f"[OK] {lid} -> {out} ({size} bytes, {len(blocks)} 代码块)")


if __name__ == "__main__":
    main()

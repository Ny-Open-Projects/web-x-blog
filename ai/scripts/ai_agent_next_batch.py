#!/usr/bin/env python3
"""从断点表按课程自然序取下一批 pending 讲次，供定时任务逐篇重写。

自然序：讲次号 5-2-2 排在 5-2-10 之前（mp4_blog_map 是字符串序，会排反）。
输出：讲次号 + 成品相对路径 + 标题，供 pack 脚本与 Write 目标路径使用。

用法：
  python3 ai_agent_next_batch.py --n 3
  python3 ai_agent_next_batch.py --n 3 --apply   # 把这批标记为 inprog
"""
import argparse
import json
import os
import re

ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
PROGRESS = os.path.join(ROOT, "target_v2", "_PROGRESS.md")
MP4MAP = os.path.join(ROOT, "graph", "mp4_blog_map.json")
LEDGER = os.path.join(ROOT, "graph", "code_ledger.json")


def natkey(lid):
    return tuple(int(x) if x.isdigit() else x for x in re.split(r"(\d+)", lid))


def read_progress():
    """讲次 -> (状态, 标题)"""
    st = {}
    for line in open(PROGRESS, encoding="utf-8"):
        m = re.match(r"^\|\s*(\w+)\s*\|\s*([\d-]+)\s*\|\s*([^|]*?)\s*\|", line)
        if m:
            st[m.group(2)] = (m.group(1), m.group(3))
    return st


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=3)
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()

    st = read_progress()
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    ledger = json.load(open(LEDGER, encoding="utf-8"))

    pend = sorted((lid for lid, (s, _) in st.items() if s == "pending"), key=natkey)
    batch = pend[:args.n]
    if not batch:
        print("没有 pending 讲次，全库完成。")
        return

    for lid in batch:
        r = mp[lid]
        blocks = len(ledger.get(lid, {}).get("blocks", []))
        print(f"{lid}\t{blocks}块\t{r['blog']}")
        if args.apply:
            # 标记 inprog：只改状态列，保留其他列
            lines = open(PROGRESS, encoding="utf-8").read().split("\n")
            for i, line in enumerate(lines):
                if re.match(rf"^\|\s*pending\s*\|\s*{re.escape(lid)}\s*\|", line):
                    c = line.split("|")
                    c[1] = " inprog "
                    lines[i] = "|".join(c)
                    break
            open(PROGRESS, "w", encoding="utf-8").write("\n".join(lines))

    if args.apply:
        print(f"[OK] 已把 {len(batch)} 篇标记为 inprog")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""全库回归体检：把每篇 done 成稿都过一遍双门禁。

这是流水线的**回归评测**（regression eval）：任何一篇坏了都要能立刻定位，
不能只看「刚写完的那几篇是绿的」。

检查项（对每个 done 行）：
  1. 成品文件存在、非空
  2. 代码门禁：所有代码围栏命中 `graph/code_ledger.json`，疑似编造 0
  3. 格式门禁：固定节齐全且有序、面试题 14~17、无破折号/弯引号/HTML 实体、
     标题无数字序号、结尾行合规、有 `$` 必有符号基础
  4. 无残留 `@@BLOCK:` 占位符

用法：
  python3 ai/scripts/ai_agent_corpus_check.py            # 全量
  python3 ai/scripts/ai_agent_corpus_check.py --chapter 10-1
  python3 ai/scripts/ai_agent_corpus_check.py --limit 30  # 只查最近 30 篇
  python3 ai/scripts/ai_agent_corpus_check.py --json      # 机器可读
"""
import argparse
import json
import os
import re
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from ai_agent_extract_code import extract_blog  # noqa: E402
from ai_agent_format_audit import audit  # noqa: E402

ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
PROGRESS = os.path.join(ROOT, "target_v2", "_PROGRESS.md")
V2 = os.path.join(ROOT, "target_v2")
MP4MAP = os.path.join(ROOT, "graph", "mp4_blog_map.json")
LEDGER = os.path.join(ROOT, "graph", "code_ledger.json")
PLACEHOLDER_RE = re.compile(r"@@BLOCK:\d+@@")
TITLE_PREFIX = "AI Agent全面进阶: "


def canonical_title(rel):
    """标题口径：文件名去掉 .md 与 NN 序号前缀；课程原名里的 `——` 换成 `：`。

    章节导航讲次（概述/小结/总结）单用文件名会得到「概述」这种无信息量标题，
    改为「所在节目录名 + 章导言/章回顾」，文件名不动以免破坏 mp4_blog_map 与断点表。
    """
    t = os.path.basename(rel)[:-3]
    t = re.sub(r"^\d{1,2}\s+", "", t)
    if t in ("概述", "总结"):
        parent = re.sub(r"^\d{1,2}\s+", "", os.path.basename(os.path.dirname(rel)))
        t = "%s 章导言" % parent
    elif t == "小结":
        parent = re.sub(r"^\d{1,2}\s+", "", os.path.basename(os.path.dirname(rel)))
        t = "%s 章回顾" % parent
    return TITLE_PREFIX + t.replace("——", "：")


def natkey(lid):
    return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", lid)]


def read_rows():
    rows = []
    for line in open(PROGRESS, encoding="utf-8"):
        if not line.startswith("|"):
            continue
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if len(c) < 5 or c[0] not in ("pending", "done", "skip", "inprog"):
            continue
        rows.append({"status": c[0], "lid": c[1], "title": c[2], "blocks": c[3],
                     "out": c[4] if len(c) > 4 else ""})
    return rows


def code_gate(path, all_sha, ledger_by_sha):
    """返回 (命中数, 疑似编造列表)。与 ai_agent_extract_code.verify 同口径。"""
    blocks = extract_blog(path)
    bad = []
    for b in blocks:
        if b["sha"] in all_sha:
            continue
        ok = False
        for src in ledger_by_sha.get(b["lang"], []):
            if b["code"] in src["code"]:
                ok = True
                break
        if not ok:
            bad.append(b)
    return len(blocks) - len(bad), bad, len(blocks)


def strict_ledger_gate(path, lid, ledger):
    """更严一档：代码块必须属于**本讲次**账本，不允许从别的讲次搬。

    全局 sha 命中只是「库里存在」；这里逐篇核对，杜绝跨讲次搬运代码。
    """
    own = ledger.get(lid, {}).get("blocks", [])
    own_sha = {b["sha"] for b in own}
    own_code = [b["code"] for b in own]
    bad = []
    for b in extract_blog(path):
        if b["sha"] in own_sha:
            continue
        if any(b["code"] in c for c in own_code):
            continue
        bad.append(b)
    return bad


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--chapter", help="只查某章，如 10-1")
    ap.add_argument("--limit", type=int, default=0, help="只查最近 N 篇（按成稿顺序）")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)

    if not os.path.exists(LEDGER):
        print("[FAIL] 账本不存在：%s" % LEDGER)
        return 2
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    all_sha = {b["sha"] for rec in ledger.values() for b in rec["blocks"]}
    ledger_by_sha = defaultdict(list)
    for rec in ledger.values():
        for b in rec["blocks"]:
            ledger_by_sha[b["lang"]].append(b)

    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    rows = [r for r in read_rows() if r["status"] == "done"]
    rows.sort(key=lambda r: natkey(r["lid"]))
    if args.chapter:
        rows = [r for r in rows if r["lid"].startswith(args.chapter + "-")]
    if args.limit:
        rows = rows[-args.limit:]

    failures = []
    checked = 0
    total_bytes = 0
    for r in rows:
        rec = mp.get(r["lid"])
        if not rec:
            failures.append((r["lid"], "无讲次映射"))
            continue
        path = os.path.join(V2, rec["blog"])
        if not os.path.exists(path):
            failures.append((r["lid"], "成品缺失: %s" % rec["blog"]))
            continue
        size = os.path.getsize(path)
        total_bytes += size
        if size == 0:
            failures.append((r["lid"], "成品为空"))
            continue
        # 断点表产出列：路径（字节数 B，账本 N 块），字节数必须与实际一致
        mo = re.match(r"^(.*)（(\d+) B，账本 (\d+) 块）$", r.get("out", ""))
        if not mo:
            failures.append((r["lid"], "断点表产出列格式异常: %r" % r.get("out", "")))
        elif int(mo.group(2)) != size:
            failures.append((r["lid"], "断点表字节数 %s != 实际 %d" % (mo.group(2), size)))
        text = open(path, encoding="utf-8").read()
        if PLACEHOLDER_RE.search(text):
            failures.append((r["lid"], "残留占位符 %s" %
                             sorted(set(PLACEHOLDER_RE.findall(text)))))
        # 标题口径统一：H1 与 front-matter title 都要等于「文件名去序号」口径
        want = canonical_title(rec["blog"])
        h1 = next((ln[2:].strip() for ln in text.split("\n") if ln.startswith("# ")), "")
        if h1 != want:
            failures.append((r["lid"], "H1 口径不符：%r != %r" % (h1, want)))
        m = re.search(r'^title:\s*"?(AI Agent全面进阶: .+?)"?\s*$', text, re.M)
        if not m:
            failures.append((r["lid"], "front-matter title 缺失或格式不符"))
        elif m.group(1) != want:
            failures.append((r["lid"], "front-matter title 口径不符：%r" % m.group(1)))
        hit, bad, nblocks = code_gate(path, all_sha, ledger_by_sha)
        if bad:
            failures.append((r["lid"], "疑似编造 %d 个: %s" % (
                len(bad), ", ".join("idx=%d lang=%s" % (b["idx"], b["lang"]) for b in bad[:5]))))
        strict = strict_ledger_gate(path, r["lid"], ledger)
        if strict:
            failures.append((r["lid"], "代码块不属于本讲次账本 %d 个: %s" % (
                len(strict), ", ".join("idx=%d lang=%s" % (b["idx"], b["lang"])
                                       for b in strict[:5]))))
        res = audit(path)
        if res["problems"]:
            failures.append((r["lid"], "格式 %d 项: %s" % (
                len(res["problems"]), " / ".join(p[:48] for p in res["problems"][:3]))))
        checked += 1

    if args.json:
        print(json.dumps({"checked": checked, "bytes": total_bytes,
                          "failures": [{"lid": a, "reason": b} for a, b in failures]},
                         ensure_ascii=False, indent=1))
        return 1 if failures else 0

    print("回归体检：检查 %d 篇，合计 %d 字节（%.1f MB）" %
          (checked, total_bytes, total_bytes / 1048576.0))
    if not failures:
        print("[OK] 全库双门禁 + 占位符检查全部通过")
        return 0
    print("[FAIL] %d 篇有问题：" % len(failures))
    for lid, reason in failures:
        print("  %-8s %s" % (lid, reason))
    return 1


if __name__ == "__main__":
    raise SystemExit(main())

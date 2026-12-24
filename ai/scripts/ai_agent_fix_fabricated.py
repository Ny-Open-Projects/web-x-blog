#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把成稿里「疑似编造」的代码围栏替换成账本原文。

背景
----
成稿由写手产出，正文里写 `@@BLOCK:idx@@` 占位，注入器原样替换账本原文。
但个别篇目里写手把占位写成了自己截短/改写的代码（例如漏掉几行），
注入器原样替换后，extract_code 的 `--verify` 判定「疑似编造」。

本脚本做的是**修回账本原文**，不改账本、不编造：
  * 按 sha 定位成稿里的问题围栏；
  * 换成账本本课对应 idx 的原文（逐字）；
  * 替换后跑 extract_code --verify + format_audit 复验；
  * 替换前先备份。

用法
----
    python3 ai_agent_fix_fabricated.py <lid> [<lid> ...]
"""
import argparse
import datetime
import json
import os
import re
import shutil
import subprocess
import sys

SCRIPTS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(SCRIPTS))
COURSE = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
TV = os.path.join(COURSE, "target_v2")
LEDGER = os.path.join(COURSE, "graph", "code_ledger.json")
MP4MAP = os.path.join(COURSE, "graph", "mp4_blog_map.json")
PY = "/usr/local/bin/python3"

FENCE_RE = re.compile(r"```(\w*)\n(.*?)```", re.S)
CODE_LANGS = {"python", "py", "go", "bash", "javascript", "typescript",
              "ts", "java", "yaml", "json", "sql"}


def norm(s):
    lines = [l.rstrip() for l in s.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return "\n".join(lines)


def sha(s):
    import hashlib
    return hashlib.sha256(norm(s).encode("utf-8")).hexdigest()[:16]


def rel_of(lid):
    mp = {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    return mp[lid]["blog"]


def fix(lid, ledger):
    path = os.path.join(TV, rel_of(lid))
    text = open(path, encoding="utf-8").read()
    blocks = ledger[lid]["blocks"]
    own = {b["sha"]: b for b in blocks}
    all_sha = {}
    for lid2, rec in ledger.items():
        for b in rec["blocks"]:
            all_sha.setdefault(b["sha"], (lid2, b))

    # 找出成稿里命中不了账本的代码围栏
    bad = []
    for i, m in enumerate(FENCE_RE.finditer(text)):
        lang, code = m.group(1).lower(), m.group(2)
        if lang not in CODE_LANGS or not norm(code):
            continue
        h = sha(code)
        if h in own or h in all_sha:
            continue
        bad.append((i, lang, h, code, m.span()))

    if not bad:
        print("[SKIP] %s 没有疑似编造的代码围栏" % lid)
        return 0

    # 给每个问题围栏找一个「账本本课块」来对：按行数与首行相似度择优
    plan = []
    for i, lang, h, code, span in bad:
        cands = [b for b in blocks if b["lang"].lower() == lang]
        if not cands:
            print("[FAIL] %s: 围栏 %d 语言 %s 在本课账本里没有候选" % (lid, i, lang))
            return 1
        best = None
        for b in cands:
            bl = norm(b["code"]).split("\n")
            cl = norm(code).split("\n")
            # 首行相同 + 行数接近 → 视为同一块的截短版
            score = 0
            if bl and cl and bl[0] == cl[0]:
                score += 100
            score -= abs(len(bl) - len(cl))
            # 代码行集合重合度
            common = len(set(cl) & set(bl))
            score += common
            if best is None or score > best[0]:
                best = (score, b)
        if best is None or best[0] <= 0:
            print("[FAIL] %s: 围栏 %d 找不到账本对应块" % (lid, i))
            return 1
        plan.append((i, span, lang, best[1]))

    bak = path + ".bak-fixfab-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    shutil.copy2(path, bak)

    out = text
    # 从后往前替换，避免偏移失效
    for i, span, lang, b in sorted(plan, key=lambda x: -x[1][0]):
        new_block = "```%s\n%s\n```" % (lang, b["code"].rstrip("\n"))
        out = out[:span[0]] + new_block + out[span[1]:]
        print("  围栏 %d：换成账本 idx=%d（%d 行）" % (i, b["idx"], b["lines"]))
    open(path, "w", encoding="utf-8").write(out)

    rc1 = subprocess.call([PY, os.path.join(SCRIPTS, "ai_agent_extract_code.py"),
                           "--verify", path, LEDGER])
    rc2 = subprocess.call([PY, os.path.join(SCRIPTS, "ai_agent_format_audit.py"), path])
    if rc1 != 0 or rc2 != 0:
        print("[FAIL] %s 修完仍不过门禁，已备份 %s，可回退" % (lid, os.path.basename(bak)))
        return 1
    print("[OK] %s 已修回账本原文（备份 %s）" % (lid, os.path.basename(bak)))
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("lids", nargs="+")
    args = ap.parse_args()
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    rc = 0
    for lid in args.lids:
        rc |= fix(lid, ledger)
    return rc


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""统一全库成稿的标题口径（front-matter title + H1）。

背景
----
契约 v4 写的是 `title: "AI Agent全面进阶: <成品原标题>"`，旧成品（target/，546/546 篇）
的 H1 一律是「文件名去掉 .md 与 NN 序号前缀」。但流水线早期把 TITLE 直接取成
「文件名去掉 .md」，于是库里出现两种口径：

  * 395 篇带 NN 序号（`AI Agent全面进阶: 02 什么是大语言模型（LLM）`）
  *  62 篇不带序号（`AI Agent全面进阶: 什么是大语言模型（LLM）`）
  *   3 篇标题文本与文件名不同（编辑改写过的）

序号是目录排序用的文件系统产物，不该进文章标题；旧成品也不带。本脚本把全库拉齐到
「文件名去掉 .md 与 NN 序号前缀」，并把课程原名里的 `——` 换成 `：`（门禁禁止标题里
出现破折号，`ai_agent_format_audit.py` 会判 FAIL）。

用法
----
    $PY ai/scripts/ai_agent_normalize_titles.py            # 预演，只报告不改文件
    $PY ai/scripts/ai_agent_normalize_titles.py --apply    # 真改，并刷新断点表字节数

只改 front-matter 的 title 行和正文 H1 两行，其余内容一字不动；改完跑
`ai_agent_corpus_check.py` 复验双门禁。
"""
import json
import os
import re
import shutil
import sys
import datetime

SCRIPTS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(SCRIPTS))
COURSE = "/Volumes/XDISK X9/学习/AI/done/other/xxx/慕课网体系课-AI Agent全栈开发工程师【完结】"
TV = os.path.join(COURSE, "target_v2")
MP4MAP = os.path.join(COURSE, "graph", "mp4_blog_map.json")
PROGRESS = os.path.join(TV, "_PROGRESS.md")
PREFIX = "AI Agent全面进阶: "

TITLE_LINE_RE = re.compile(r'^(title:\s*")?(AI Agent全面进阶: .+?)(")?\s*$')
H1_RE = re.compile(r"^# (AI Agent全面进阶: .+)$")


def canonical(rel):
    t = os.path.basename(rel)[:-3]
    t = re.sub(r"^\d{1,2}\s+", "", t)
    t = t.replace("——", "：")
    return PREFIX + t


def rewrite(path, want):
    """把 front-matter title 与 H1 都改成 want；返回 (是否改动, 新字节数)。"""
    with open(path, encoding="utf-8") as f:
        text = f.read()
    lines = text.split("\n")
    changed = False
    for i, ln in enumerate(lines):
        if ln.startswith("title:") or TITLE_LINE_RE.match(ln):
            new = 'title: "%s"' % want
            if ln != new:
                lines[i] = new
                changed = True
            break
    for i, ln in enumerate(lines):
        if ln.startswith("# "):
            new = "# " + want
            if ln != new:
                lines[i] = new
                changed = True
            break
    if not changed:
        return False, len(text.encode("utf-8"))
    out = "\n".join(lines)
    with open(path, "w", encoding="utf-8") as f:
        f.write(out)
    return True, len(out.encode("utf-8"))


ROW_RE = re.compile(
    r"^(\| done \| [^|]+ \| [^|]+ \| [^|]+ \| (.+?)（)(\d+)( B，账本 \d+ 块） \|)$")


def refresh_progress(sizes):
    """把断点表产出列里的字节数刷新成实际值（只改字节数，不动状态）。"""
    if not os.path.exists(PROGRESS):
        return 0
    with open(PROGRESS, encoding="utf-8") as f:
        lines = f.read().split("\n")
    n = 0
    for i, ln in enumerate(lines):
        m = ROW_RE.match(ln)
        if not m:
            continue
        rel = m.group(2).strip()
        if rel not in sizes:
            continue
        new = m.group(1) + str(sizes[rel]) + m.group(4)
        if new != ln:
            lines[i] = new
            n += 1
    if n:
        bak = PROGRESS + ".bak-title-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
        shutil.copy2(PROGRESS, bak)
        with open(PROGRESS, "w", encoding="utf-8") as f:
            f.write("\n".join(lines))
    return n


def backfill_progress(mp):
    """把早期批次的「产出列只有裸标题」补成标准格式：路径（字节数 B，账本 N 块）。

    早期 247 行只写了标题，没有路径与字节数，断点表无法机器核对产出。
    这里用 mp4_blog_map 的 blog 路径 + 实际文件大小 + 账本块数补齐。
    """
    mp_by_id = {r["lesson_id"]: r for r in mp}
    ledger_path = os.path.join(COURSE, "graph", "code_ledger.json")
    ledger = json.load(open(ledger_path, encoding="utf-8")) if os.path.exists(ledger_path) else {}
    with open(PROGRESS, encoding="utf-8") as f:
        lines = f.read().split("\n")
    n = 0
    for i, ln in enumerate(lines):
        if not ln.startswith("| done |"):
            continue
        c = [x.strip() for x in ln.strip().strip("|").split("|")]
        if len(c) < 5 or re.match(r"^(.*)（\d+ B，账本 \d+ 块）$", c[4]):
            continue
        lid = c[1]
        rec = mp_by_id.get(lid)
        if not rec:
            continue
        path = os.path.join(TV, rec["blog"])
        if not os.path.exists(path):
            continue
        blocks = len(ledger.get(lid, {}).get("blocks", []))
        size = os.path.getsize(path)
        c[4] = "%s（%d B，账本 %d 块）" % (rec["blog"], size, blocks)
        new = "| " + " | ".join(c) + " |"
        if new != ln:
            lines[i] = new
            n += 1
    if n:
        bak = PROGRESS + ".bak-backfill-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S")
        shutil.copy2(PROGRESS, bak)
        with open(PROGRESS, "w", encoding="utf-8") as f:
            f.write("\n".join(lines))
    return n


def main():
    apply_ = "--apply" in sys.argv
    mp = json.load(open(MP4MAP, encoding="utf-8"))
    changed, conform, sizes = [], 0, {}
    for rec in mp:
        rel = rec["blog"]
        path = os.path.join(TV, rel)
        if not os.path.exists(path):
            continue
        want = canonical(rel)
        with open(path, encoding="utf-8") as f:
            head = f.read(4000)
        h1 = next((l[2:].strip() for l in head.split("\n") if l.startswith("# ")), "")
        if h1 == want:
            conform += 1
            sizes[rel] = os.path.getsize(path)
            continue
        changed.append((rec["lesson_id"], rel, h1, want))
        if apply_:
            _, size = rewrite(path, want)
            sizes[rel] = size
        else:
            sizes[rel] = os.path.getsize(path)
    print("口径：%s" % canonical("示例/05 WebStorm编辑器配置-提升TS代码开发效率.md"))
    print("已合规 %d 篇，需改 %d 篇" % (conform, len(changed)))
    for lid, rel, old, want in changed[:12]:
        print("  %-8s %s" % (lid, rel))
        print("      旧: %s" % old)
        print("      新: %s" % want)
    if len(changed) > 12:
        print("  ... 其余 %d 篇同规则" % (len(changed) - 12))
    if not apply_:
        print("[DRY-RUN] 未改任何文件，加 --apply 执行")
        return 0
    n = refresh_progress(sizes)
    b = backfill_progress(mp)
    print("[OK] 已统一 %d 篇标题；断点表字节数刷新 %d 行；产出列补全 %d 行"
          % (len(changed), n, b))
    return 0


if __name__ == "__main__":
    sys.exit(main())

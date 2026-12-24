#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把章节导航讲次的标题改成站内有辨识度的「父节目录名 + 章导言/章回顾」。

写手按文件名口径写了「概述 / 小结」，与 `ai_agent_corpus_check.canonical_title()`
不一致，全库体检会判红。本脚本只改 front-matter 的 `title:` 行与正文第一个 `# ` 标题行，
不碰其它内容，改完保持字节数变化可追溯。

用法：
  python3 fix_nav_titles.py            # 只报告不一致
  python3 fix_nav_titles.py --write    # 落盘（先备份 .bak-title-<时间>）
  python3 fix_nav_titles.py --write 1-4-6 2-3-13
"""
import datetime
import json
import os
import re
import shutil
import sys

R = ("/Volumes/XDISK X9/学习/AI/done/other/xxx/"
     "慕课网体系课-AI Agent全栈开发工程师【完结】")
PROGRESS = os.path.join(R, "target_v2", "_PROGRESS.md")
TITLE_PREFIX = "AI Agent全面进阶: "


def canonical(rel):
    t = os.path.basename(rel)[:-3]
    t = re.sub(r"^\d{1,2}\s+", "", t)
    if t in ("概述", "总结"):
        parent = re.sub(r"^\d{1,2}\s+", "", os.path.basename(os.path.dirname(rel)))
        t = "%s 章导言" % parent
    elif t == "小结":
        parent = re.sub(r"^\d{1,2}\s+", "", os.path.basename(os.path.dirname(rel)))
        t = "%s 章回顾" % parent
    return TITLE_PREFIX + t.replace("——", "：")


def targets(only):
    mp = {r["lesson_id"]: r for r in json.load(open(
        os.path.join(R, "graph", "mp4_blog_map.json"), encoding="utf-8"))}
    rows = []
    for ln in open(PROGRESS, encoding="utf-8"):
        if not ln.startswith("|"):
            continue
        c = [x.strip() for x in ln.strip().strip("|").split("|")]
        if len(c) < 5 or c[0] not in ("skip", "done", "pending", "inprog"):
            continue
        if only and c[1] not in only:
            continue
        out = c[4]
        m = re.match(r"^(.*?)（\d+ B，账本 \d+ 块）$", out)
        rel = m.group(1) if m else out.split("（")[0]
        if not rel.endswith(".md"):
            rec = mp.get(c[1])
            rel = rec["blog"] if rec else ""
        if not rel.endswith(".md"):
            continue
        if not re.search(r"/\d{1,2}\s*(概述|小结|总结)\.md$", rel):
            continue
        rows.append((c[1], rel, canonical(rel)))
    return rows


def main():
    a = sys.argv[1:]
    write = "--write" in a
    only = {x for x in a if not x.startswith("--")}
    rows = targets(only)
    stamp = datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    bad = 0
    for lid, rel, want in rows:
        p = os.path.join(R, "target_v2", rel)
        if not os.path.exists(p):
            print("%s  MISSING %s" % (lid, rel))
            continue
        raw = open(p, encoding="utf-8").read()
        cur_t = re.search(r'^title:\s*"?(.*?)"?\s*$', raw, re.M)
        cur_h = re.search(r"^# (.+)$", raw, re.M)
        t_ok = cur_t and cur_t.group(1).strip() == want
        h_ok = cur_h and cur_h.group(1).strip() == want
        if t_ok and h_ok:
            continue
        bad += 1
        print("%s  title=%r h1=%r -> %r" % (
            lid, cur_t.group(1) if cur_t else None,
            cur_h.group(1) if cur_h else None, want))
        if not write:
            continue
        new = raw
        if cur_t and not t_ok:
            new = re.sub(r'^title:\s*.*$', 'title: "%s"' % want, new, count=1, flags=re.M)
        if cur_h and not h_ok:
            new = re.sub(r"^# .*$", "# " + want, new, count=1, flags=re.M)
        if "…" in want or '"' in want:
            raise SystemExit("标题里出现异常字符，人工处理：%r" % want)
        shutil.copy2(p, p + ".bak-title-" + stamp)
        open(p, "w", encoding="utf-8", newline="\n").write(new)
    print("total=%d mismatched=%d write=%s" % (len(rows), bad, write))
    return 0


if __name__ == "__main__":
    sys.exit(main())

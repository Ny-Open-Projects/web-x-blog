#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AI Agent 课程进站：target_v2 成品 -> work/40.ai-agent/blog。

红线：
- 源目录只读，绝不修改、删除、移动任何源文件。
- slug 用 4 位全局序打头，天然消解跨章同名（如两处 "01 概述.md"）。
- date 按章序递增重排，避免 472 篇挤在 6 个日期上导致首页/归档顺序漂移。
- 默认 dry-run，只有 --write 才落盘；落盘后逐文件哈希对账，不平即报错退出。

用法：
  python3 ai_agent_publish.py            # dry-run，只出清单
  python3 ai_agent_publish.py --write    # 真进站
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from datetime import datetime, timedelta

SRC = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】/target_v2"
)
DST = "/Users/Wang/Code/github/web-x-blog/work/40.ai-agent/blog"
MANIFEST = "/Users/Wang/Code/github/web-x-blog/ai/memory/ai_agent_publish_manifest.json"

BASE_DATE = datetime(2026, 11, 15, 9, 0, 0)
STEP = timedelta(minutes=6)
CAT_TOP = "AI Agent全栈开发"
REQUIRED_FM = ("title", "date", "categories", "tags")

NUM_HEAD = re.compile(r"^(\d+)")
NAME_HEAD = re.compile(r"^\d+[.\-、\s]*")
BAD_CHARS = re.compile(r"[\\/:*?\"<>|\s]+")
PLACEHOLDER_IMG = re.compile(
    r"^\s*!\[[^\]]*\]\(\s*image\.jpg[^)]*\)\s*$", re.M
)


def natural_key(rel: str):
    """按目录/文件名的数字前缀排序：章 -> 节 -> 讲。"""
    parts = rel.split(os.sep)

    def num(s: str) -> int:
        m = NUM_HEAD.match(s)
        return int(m.group(1)) if m else 999

    return tuple(num(p) for p in parts)


def split_front_matter(text: str):
    if not text.startswith("---\n"):
        return None, text
    end = text.find("\n---\n", 4)
    if end == -1:
        return None, text
    return text[4:end], text[end + 5 :]


def fm_get(fm: str, key: str) -> str:
    m = re.search(r"^%s:\s*(.*)$" % re.escape(key), fm, re.M)
    return m.group(1).strip() if m else ""


def make_slug(seq: int, rel: str, title: str) -> str:
    parts = rel.split(os.sep)
    ch_m = NUM_HEAD.match(parts[0])
    ch = int(ch_m.group(1)) if ch_m else 0
    base = os.path.basename(rel)[: -len(".md")]
    ls_m = NUM_HEAD.match(base)
    ls = int(ls_m.group(1)) if ls_m else 0
    name = NAME_HEAD.sub("", base)
    if not name:
        name = re.sub(r"^AI Agent全面进阶:\s*", "", title)
    name = BAD_CHARS.sub("-", name).strip("-")[:48].strip("-")
    return "%04d-%02d-%02d-%s" % (seq, ch, ls, name or "lesson")


def build_plan():
    files = []
    for dp, _, fs in os.walk(SRC):
        for f in fs:
            if not f.endswith(".md") or f.startswith("_"):
                continue
            p = os.path.join(dp, f)
            files.append((os.path.relpath(p, SRC), p))
    files.sort(key=lambda x: (natural_key(x[0]), x[0]))

    plan = []
    problems = {
        "no_front_matter": [],
        "missing_fields": [],
        "wrong_top_category": [],
        "placeholder_img": [],
        "slug_collision": [],
    }
    seen_slug = {}

    for i, (rel, path) in enumerate(files):
        raw = open(path, encoding="utf-8").read()
        fm, body = split_front_matter(raw)
        if fm is None:
            problems["no_front_matter"].append(rel)
            fm, body = "", raw
        miss = [k for k in REQUIRED_FM if not fm_get(fm, k)]
        if miss:
            problems["missing_fields"].append((rel, miss))
        cats = fm_get(fm, "categories")
        if cats and not cats.strip("[").startswith(CAT_TOP):
            problems["wrong_top_category"].append((rel, cats))
        if PLACEHOLDER_IMG.search(body):
            problems["placeholder_img"].append(rel)

        title = fm_get(fm, "title").strip('"')
        slug = make_slug(i + 1, rel, title)
        if slug in seen_slug:
            problems["slug_collision"].append((slug, seen_slug[slug], rel))
        seen_slug[slug] = rel
        dt = BASE_DATE + STEP * i
        plan.append(
            {
                "seq": i + 1,
                "src": path,
                "rel": rel,
                "slug": slug,
                "title": title,
                "date": dt.strftime("%Y-%m-%d %H:%M:%S"),
            }
        )
    return plan, problems


def render(text: str, dt: str) -> str:
    fm, body = split_front_matter(text)
    if fm is None:
        raise ValueError("front-matter 缺失")
    if re.search(r"^date:.*$", fm, re.M):
        fm = re.sub(r"^date:.*$", "date: " + dt, fm, count=1, flags=re.M)
    else:
        fm = fm.rstrip("\n") + "\ndate: " + dt
    # 只剥围栏外的占位图：mistune 篇的 md_text 示例代码内含 ![Alt text](image.jpg)，
    # 围栏内剥行会让代码块与账本失配（extract_code 判疑似编造）。
    out_lines = []
    in_fence = False
    for line in body.splitlines(keepends=True):
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
            out_lines.append(line)
        elif in_fence or not PLACEHOLDER_IMG.match(line):
            out_lines.append(line)
    body = "".join(out_lines)
    return "---\n" + fm + "\n---\n" + body


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true", help="真进站，默认 dry-run")
    args = ap.parse_args()

    plan, problems = build_plan()
    print("模式: %s" % ("WRITE" if args.write else "dry-run"))
    print("源成品: %d 篇" % len(plan))
    print("章数: %d" % len({p["rel"].split(os.sep)[0] for p in plan}))
    print("slug 唯一: %d / 冲突 %d" %
          (len(plan) - len(problems["slug_collision"]), len(problems["slug_collision"])))
    print("front-matter 缺失: %d ; 缺字段: %d ; 顶层分类不符: %d ; 占位图: %d" % (
        len(problems["no_front_matter"]), len(problems["missing_fields"]),
        len(problems["wrong_top_category"]), len(problems["placeholder_img"])))
    print("日期范围: %s ~ %s" % (plan[0]["date"], plan[-1]["date"]))
    print("最长 slug: %d 字符" % max(len(p["slug"]) for p in plan))
    print("\n样例:")
    for p in plan[:3] + plan[-2:]:
        print("  %s -> %s  (%s)" % (p["rel"][:52], p["slug"], p["date"][:10]))

    hard = (problems["no_front_matter"] or problems["missing_fields"]
            or problems["slug_collision"])
    if hard:
        print("\n[HARD] 存在硬阻断项，停止：")
        for k in ("no_front_matter", "missing_fields", "slug_collision"):
            for item in problems[k][:5]:
                print("  %s: %r" % (k, item))
        return 2

    os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
    if not args.write:
        json.dump(plan, open(MANIFEST, "w", encoding="utf-8"),
                  ensure_ascii=False, indent=1)
        print("\n[DRY] 清单写入 %s；未落盘。" % MANIFEST)
        return 0

    os.makedirs(DST, exist_ok=True)
    expect = {}
    for p in plan:
        text = render(open(p["src"], encoding="utf-8").read(), p["date"])
        out = os.path.join(DST, p["slug"] + ".md")
        with open(out, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        expect[p["slug"] + ".md"] = hashlib.sha256(
            text.encode("utf-8")).hexdigest()

    actual = sorted(f for f in os.listdir(DST) if f.endswith(".md"))
    extra = sorted(set(actual) - set(expect))
    missing = sorted(set(expect) - set(actual))
    bad = []
    for name, digest in expect.items():
        got = hashlib.sha256(
            open(os.path.join(DST, name), "rb").read()).hexdigest()
        if got != digest:
            bad.append(name)

    print("\n[WRITE] 落盘 %d 篇 -> %s" % (len(expect), DST))
    print("对账: 多余 %d ; 缺失 %d ; 哈希不符 %d" %
          (len(extra), len(missing), len(bad)))
    if extra or missing or bad:
        print("  extra:", extra[:3], "missing:", missing[:3], "bad:", bad[:3])
        return 3
    json.dump(plan, open(MANIFEST, "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print("清单写入 %s" % MANIFEST)
    print("三段对账全绿")
    return 0


if __name__ == "__main__":
    sys.exit(main())

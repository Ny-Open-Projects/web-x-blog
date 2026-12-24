#!/usr/bin/env python3
"""渡一前端大师课：Desktop new2 包 -> 项目内 source/target -> Hexo _posts/duiyi。

红线：
- 桌面源目录只读，绝不删除；一律 copy2 复制进项目。
- 正文集合固定为五个阶段目录下排除 README.md 的 1900 篇。
- 发布 slug 用 ASCII 稳定编号；front-matter 必填 title/date/categories/tags。
- 图片复制到 source/images/duiyi/，改写为 /images/duiyi/ 绝对路径。
- md 内链能解析到正文的改写为 Hexo URL，其余降级为纯文本，保证零坏链。
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
from collections import Counter
from datetime import datetime
from urllib.parse import unquote

from duyi_terms import normalize

SRC = "/Users/Wang/Desktop/new2/渡一前端大师课"
TARGET = os.path.join(SRC, "target")
WORK = "/Users/Wang/Code/github/web-x-blog/work"
SRC_DST = os.path.join(WORK, "source", "38.渡一前端大师课")
TGT_DST = os.path.join(WORK, "target", "38.渡一前端大师课")
POSTS = os.path.join(WORK, "blog", "source", "_posts", "duiyi")
IMAGES = os.path.join(WORK, "blog", "source", "images", "duiyi")
REPORT = "/Users/Wang/Code/github/web-x-blog/ai/memory/duyi-publish-report.json"
MAP = "/Users/Wang/Code/github/web-x-blog/ai/memory/duyi-publish-map.json"

STAGES = ["01 技术提升", "02 就业提升", "03 笔面试题", "04 项目实战", "05 闲聊"]
STAGE_CODE = {
    "01 技术提升": "tech",
    "02 就业提升": "career",
    "03 笔面试题": "interview",
    "04 项目实战": "project",
    "05 闲聊": "chat",
}
DATE = "2026-12-05 09:00:00"
URL_PREFIX = "/2026/12/05/duiyi/"

IMG_RE = re.compile(r"!\[([^\]]*)\]\(([^)]+)\)")
MDLINK_RE = re.compile(r"\[([^\]]+)\]\(([^)]+\.md(?:\#[^)]*)?)\)")
H1_RE = re.compile(r"^#\s+(.+?)\s*$", re.M)
H2_RE = re.compile(r"^##\s+(.+)$", re.M)
# 实录逐句切分产生的口语行不是结构化标题，降级为正文段落。
ORAL_H2_RE = re.compile(
    r"^(然后|那么|就是|这个|那个|所以说|接下来|因为|而且|我们先|我们看|这里|"
    r"ok|OK|嗯|啊|对[，,]|好[，,]|好了|下面|接着|如果|大家|它|他|把|再[，,]?来|"
    r"你看|注意一下|可以的|没错的|是不是|怎么办|另外|还有|等于|相当|意思是|换句话)"
)
GUIDE_CAT_RE = re.compile(r"\*\*合集\*\*：([^｜\n]+)")
GUIDE_MOD_RE = re.compile(r"\*\*模块\*\*：([^｜\n]+)")


def yq(s: str) -> str:
    """YAML 双引号标量转义。"""
    return s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ")


def collect_articles():
    items = []
    idx = 0
    for stage in STAGES:
        stage_dir = os.path.join(TARGET, stage)
        mods = sorted(
            d for d in os.listdir(stage_dir)
            if os.path.isdir(os.path.join(stage_dir, d))
        )
        for mi, mod in enumerate(mods, 1):
            mod_dir = os.path.join(stage_dir, mod)
            files = []
            for root, _dirs, names in os.walk(mod_dir):
                for name in names:
                    if name.lower().endswith(".md") and name.lower() != "readme.md":
                        files.append(os.path.join(root, name))
            for ai, path in enumerate(sorted(files), 1):
                idx += 1
                slug = f"{idx:04d}-{STAGE_CODE[stage]}-m{mi:02d}-{ai:03d}"
                items.append({
                    "idx": idx,
                    "slug": slug,
                    "stage": stage,
                    "module": mod,
                    "src": path,
                    "url": URL_PREFIX + slug + "/",
                })
    return items


def ingest_source_target():
    """把桌面包的 source / target 复制进项目，桌面原件不动。"""
    copied = {}
    # source：桌面包顶层除 target 外的全部内容
    os.makedirs(SRC_DST, exist_ok=True)
    for name in sorted(os.listdir(SRC)):
        if name == "target":
            continue
        s = os.path.join(SRC, name)
        d = os.path.join(SRC_DST, name)
        if os.path.isdir(s):
            shutil.copytree(s, d, dirs_exist_ok=True)
        else:
            shutil.copy2(s, d)
    copied["source"] = SRC_DST

    os.makedirs(TGT_DST, exist_ok=True)
    shutil.copytree(TARGET, TGT_DST, dirs_exist_ok=True)
    copied["target"] = TGT_DST
    return copied


def copy_images():
    src_dir = os.path.join(TARGET, "assets", "img")
    os.makedirs(IMAGES, exist_ok=True)
    names = sorted(os.listdir(src_dir))
    for name in names:
        s = os.path.join(src_dir, name)
        if os.path.isfile(s):
            shutil.copy2(s, os.path.join(IMAGES, name))
    return names


def build():
    os.makedirs(POSTS, exist_ok=True)
    image_names = copy_images()
    image_set = set(image_names)
    articles = collect_articles()
    by_path = {a["src"]: a for a in articles}

    stats = Counter()
    unresolved = Counter()
    missing_images = []
    pipeline = []

    for a in articles:
        raw = open(a["src"], encoding="utf-8", errors="replace").read()
        # P1 术语规范化：必须在提取 H1 之前做，让 front-matter title 同步修正。
        raw, term_recs = normalize(raw)
        stats["terms_normalized"] += len(term_recs)
        m = H1_RE.search(raw)
        title = m.group(1).strip() if m else os.path.splitext(os.path.basename(a["src"]))[0]
        gc = GUIDE_CAT_RE.search(raw)
        gm = GUIDE_MOD_RE.search(raw)
        cat = gc.group(1).strip() if gc else "前端技术"
        module = gm.group(1).strip() if gm else a["module"]

        body = raw

        # 1) 图片绝对化
        def img_sub(match):
            alt, url = match.group(1), match.group(2).strip()
            path_part = unquote(url.split()[0])
            if "assets/img/" in path_part:
                name = os.path.basename(path_part)
                if name in image_set:
                    stats["img_rewritten"] += 1
                    return f"![{alt}](/images/duiyi/{name})"
                if len(missing_images) < 10:
                    missing_images.append((a["src"], url))
                stats["img_missing"] += 1
                return f"![{alt}](/images/duiyi/{name})"
            return match.group(0)

        body = IMG_RE.sub(img_sub, body)

        # 2) md 内链改写 / 降级
        def link_sub(match):
            text, url = match.group(1), match.group(2)
            clean, sep, anchor = url.partition("#")
            path_part = unquote(clean)
            if path_part.startswith("http://") or path_part.startswith("https://"):
                return match.group(0)
            real = os.path.normpath(os.path.join(os.path.dirname(a["src"]), path_part))
            target = by_path.get(real)
            if target:
                suffix = "#" + anchor if anchor else ""
                stats["link_rewritten"] += 1
                return f"[{text}]({target['url']}{suffix})"
            if os.path.basename(real).lower() == "readme.md":
                unresolved["README"] += 1
            elif "/domains/" in real:
                unresolved["domains"] += 1
            elif "/materials/" in real or "/资料/" in real or "/library/" in real:
                unresolved["materials"] += 1
            else:
                unresolved["other"] += 1
            stats["link_downgraded"] += 1
            return text

        body = MDLINK_RE.sub(link_sub, body)

        # 3) 口语化伪标题降级：只保留真正的结构化小节标题。
        def h2_sub(match):
            text = match.group(1).strip()
            if ORAL_H2_RE.match(text) or (
                len(text) > 45 and not re.match(r"^[A-Za-z0-9\(\)\[`]", text)
            ):
                stats["h2_downgraded"] += 1
                return text
            return match.group(0)

        body = H2_RE.sub(h2_sub, body)

        front = (
            "---\n"
            "disableNunjucks: true\n"
            f'title: "{yq(title)}"\n'
            f"date: {DATE}\n"
            f'categories: ["{yq("渡一前端大师课")}", "{yq(cat)}"]\n'
            f'tags: ["{yq("前端")}", "{yq(cat)}", "{yq(module)}"]\n'
            "---\n\n"
        )
        out = os.path.join(POSTS, a["slug"] + ".md")
        with open(out, "w", encoding="utf-8", newline="\n") as f:
            f.write(front + body.lstrip("\ufeff"))

        pipeline.append({
            "slug": a["slug"],
            "title": title,
            "src": a["src"],
            "url": a["url"],
        })

    report = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "articles": len(articles),
        "images_copied": len(image_names),
        "stats": dict(stats),
        "unresolved_link_types": dict(unresolved),
        "missing_images": missing_images,
    }
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    with open(REPORT, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    with open(MAP, "w", encoding="utf-8") as f:
        json.dump(pipeline, f, ensure_ascii=False)
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ingest", action="store_true", help="复制 source/target 进项目")
    ap.add_argument("--publish", action="store_true", help="生成最终 blog")
    args = ap.parse_args()
    if not args.ingest and not args.publish:
        args.ingest = args.publish = True
    if args.ingest:
        print("ingest:", json.dumps(ingest_source_target(), ensure_ascii=False))
    if args.publish:
        print("publish:", json.dumps(build(), ensure_ascii=False))


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""渡一最终 blog 的可证伪质检守卫。任何一项失败即非零退出。"""
from __future__ import annotations

import json
import os
import re
import sys

POSTS = "/Users/Wang/Code/github/web-x-blog/work/blog/source/_posts/duiyi"
IMAGES = "/Users/Wang/Code/github/web-x-blog/work/blog/source/images/duiyi"
MAP = "/Users/Wang/Code/github/web-x-blog/ai/memory/duyi-publish-map.json"
REPORT = "/Users/Wang/Code/github/web-x-blog/ai/memory/duyi-publish-report.json"
EXPECT_ARTICLES = 2000

FM_RE = re.compile(
    r"^---\ndisableNunjucks: true\ntitle: \"(.+)\"\ndate: (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\n"
    r"categories: \[\".+\"\]\ntags: \[\".+\"\]\n---\n",
)
IMG_RE = re.compile(r"!\[[^\]]*\]\(([^)]+)\)")
MD_LINK_RE = re.compile(r"\]\(([^)]+\.md(?:\#[^)]*)?)\)")
FENCE_RE = re.compile(r"^```", re.M)
H2_RE = re.compile(r"^##\s+(.+)$", re.M)
ORAL_H2_RE = re.compile(
    r"^(然后|那么|就是|这个|那个|所以说|接下来|因为|而且|我们先|我们看|这里|"
    r"ok|OK|嗯|啊|对[，,]|好[，,]|好了|下面|接着|如果|大家|它|他|把|再[，,]?来|"
    r"你看|注意一下|可以的|没错的|是不是|怎么办|另外|还有|等于|相当|意思是|换句话)"
)

errors = []
checks = []


def check(name, cond, detail=""):
    checks.append((name, bool(cond), detail))
    if not cond:
        errors.append(f"{name}: {detail}")


def main():
    files = sorted(f for f in os.listdir(POSTS) if f.endswith(".md")) if os.path.isdir(POSTS) else []
    check("文章数", len(files) == EXPECT_ARTICLES, f"期望 {EXPECT_ARTICLES}，实得 {len(files)}")
    check("slug 唯一", len(set(files)) == len(files), f"重复 {len(files) - len(set(files))}")
    bad_slug = [f for f in files if not re.fullmatch(r"\d{4}-(?:tech|career|interview|project|chat)-m\d{2}-\d{3}\.md", f)]
    check("slug ASCII 规范", not bad_slug, f"异常 {bad_slug[:3]}")

    img_names = set(os.listdir(IMAGES)) if os.path.isdir(IMAGES) else set()
    check("图片资源", len(img_names) >= 470, f"实得 {len(img_names)}")

    missing_img = []
    leftover_rel_img = []
    leftover_md_link = []
    bad_fm = []
    bad_fence = []
    bad_triple_quote = []
    no_h1 = []
    title_mismatch = []
    too_small = []
    no_h2 = []
    nav_only = []
    oral_h2 = []

    for name in files:
        raw = open(os.path.join(POSTS, name), encoding="utf-8", errors="replace").read()
        m = FM_RE.match(raw)
        if not m:
            if len(bad_fm) < 5:
                bad_fm.append(name)
            continue
        title = m.group(1)
        body = raw[m.end():]
        h1 = re.search(r"^#\s+(.+?)\s*$", body, re.M)
        if not h1:
            if len(no_h1) < 5:
                no_h1.append(name)
        elif h1.group(1).strip() != title:
            if len(title_mismatch) < 5:
                title_mismatch.append(name)
        # 有意义 / 有标题 / 有结构化输出：每篇都要有正文体量与二级小节，不许空壳或纯导航页。
        size = os.path.getsize(os.path.join(POSTS, name))
        if size < 2000 and len(too_small) < 5:
            too_small.append((name, size))
        h2s = H2_RE.findall(body)
        if not h2s and len(no_h2) < 5:
            no_h2.append(name)
        bad_h2 = [
            h.strip() for h in h2s
            if ORAL_H2_RE.match(h.strip())
            or (len(h.strip()) > 45 and not re.match(r"^[A-Za-z0-9\(\)\[`]", h.strip()))
        ]
        if bad_h2 and len(oral_h2) < 5:
            oral_h2.append((name, bad_h2[:2]))
        substantive = re.sub(r"^>\s*\*\*.*$", "", body, flags=re.M)
        substantive = re.sub(r"⬅️.*|➡️.*", "", substantive)
        if len(substantive) < 500 and len(nav_only) < 5:
            nav_only.append((name, len(substantive)))
        if "'''" in body:
            if len(bad_triple_quote) < 5:
                bad_triple_quote.append(name)
        if len(FENCE_RE.findall(body)) % 2:
            if len(bad_fence) < 5:
                bad_fence.append(name)
        for u in IMG_RE.findall(body):
            u = u.strip()
            if u.startswith("/images/duiyi/"):
                bn = u[len("/images/duiyi/"):].split()[0]
                if bn not in img_names and len(missing_img) < 5:
                    missing_img.append((name, u))
            elif "assets/img/" in u and len(leftover_rel_img) < 5:
                leftover_rel_img.append((name, u))
        for u in MD_LINK_RE.findall(body):
            if not u.startswith("http") and len(leftover_md_link) < 5:
                leftover_md_link.append((name, u))

    check("front-matter 完整", not bad_fm, f"异常 {bad_fm}")
    check("H1 存在", not no_h1, f"缺失 {no_h1}")
    check("title 与 H1 一致", not title_mismatch, f"不一致 {title_mismatch}")
    check("每篇有正文体量", not too_small, f"过小 {too_small}")
    check("每篇有结构化小节", not no_h2, f"无二级小节 {no_h2}")
    check("无口语化伪标题", not oral_h2, f"伪标题 {oral_h2}")
    check("每篇非纯导航页", not nav_only, f"纯导航 {nav_only}")
    check("无三单引号残留", not bad_triple_quote, f"残留 {bad_triple_quote}")
    check("代码围栏闭合", not bad_fence, f"未闭合 {bad_fence}")
    check("图片文件齐全", not missing_img, f"缺失 {missing_img}")
    check("无相对图片路径", not leftover_rel_img, f"残留 {leftover_rel_img}")
    check("无 md 内链残留", not leftover_md_link, f"残留 {leftover_md_link}")

    if os.path.exists(MAP):
        mp = json.load(open(MAP, encoding="utf-8"))
        check("映射表篇数", len(mp) == EXPECT_ARTICLES, f"实得 {len(mp)}")
    if os.path.exists(REPORT):
        rep = json.load(open(REPORT, encoding="utf-8"))
        check("发布报告篇数", rep.get("articles") == EXPECT_ARTICLES, f"实得 {rep.get('articles')}")

    for name, ok, detail in checks:
        print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""))
    if errors:
        print(f"\nQC FAILED: {len(errors)} 项")
        sys.exit(1)
    print(f"\nQC PASS ✅ ({len(checks)} 项)")


if __name__ == "__main__":
    main()

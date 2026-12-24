#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AI Agent 课程索引生成：
1. source/courses/ai-agent.md —— 24 章分组 + 472 篇 post_path 链接
2. 两处课程总览：计数 27->28 / 12314->12786，并插入课程卡片（幂等）
3. 主题菜单挂「AI Agent」入口（幂等）

链接一律用 Hexo 原生 {% post_path %}，由构建期按真实 permalink 解析，
不手算 URL，避免 cid 层级变化导致 472 个死链。
"""
from __future__ import annotations

import html
import json
import os
import re
from collections import OrderedDict

ROOT = "/Users/Wang/Code/github/web-x-blog"
BLOG = os.path.join(ROOT, "work", "blog")
MANIFEST = os.path.join(ROOT, "ai", "memory", "ai_agent_publish_manifest.json")
COURSE_PAGE = os.path.join(BLOG, "source", "courses", "ai-agent.md")
OVERVIEWS = [
    os.path.join(BLOG, "source", "index.md"),
    os.path.join(BLOG, "source", "courses", "index.md"),
]
THEME_CFG = os.path.join(BLOG, "themes", "landscape2", "_config.yml")

COURSE_TITLE = "AI Agent全栈开发"
COURSE_DIR = "ai-agent"
OLD_COURSES, OLD_NOTES = 27, 12314
NEW_NOTES = OLD_NOTES + 472


def lesson_name(rel: str) -> str:
    base = os.path.basename(rel)[: -len(".md")]
    return re.sub(r"^\d+[.\-、\s]*", "", base).strip() or base


def chapter_name(top: str) -> str:
    return re.sub(r"^\d+[.\-、\s]*", "", top).strip() or top


def build_course_page() -> tuple[str, int, int]:
    plan = json.load(open(MANIFEST, encoding="utf-8"))
    groups: "OrderedDict[str, list]" = OrderedDict()
    for p in plan:
        top = p["rel"].split(os.sep)[0]
        groups.setdefault(top, []).append(p)

    tops = list(groups)
    nav, sections = [], []
    for i, top in enumerate(tops, 1):
        cid = "ch%02d" % i
        items = sorted(groups[top], key=lambda x: x["seq"])
        nav.append(
            "<a href='#%s' style='display:inline-block;border:1px solid #e3e8ef;"
            "border-radius:8px;padding:6px 10px;text-decoration:none;color:inherit;"
            "font-size:13px'>%02d %s · %d</a>"
            % (cid, i, html.escape(chapter_name(top)), len(items))
        )
        links = "\n".join(
            "<a href='{%% post_path %s %%}' style='display:block;padding:4px 0;"
            "text-decoration:none;color:#1f6feb;font-size:14px'>%s</a>"
            % (p["slug"], html.escape(lesson_name(p["rel"])))
            for p in items
        )
        sections.append(
            "<h2 id='%s' style='margin-top:30px;padding-bottom:6px;"
            "border-bottom:1px solid #eee;font-size:19px'>%02d %s "
            "<span style='color:#999;font-size:13px;font-weight:400'>%d 篇</span></h2>\n"
            "<div style='display:grid;grid-template-columns:repeat(auto-fill,"
            "minmax(330px,1fr));gap:2px 22px;margin-top:10px'>\n%s\n</div>"
            % (cid, i, html.escape(chapter_name(top)), len(items), links)
        )

    title = "# %s\n\n" % COURSE_TITLE
    head = (
        "<h1 style='margin-bottom:6px'>%s</h1>\n"
        "<p style='color:#666'>慕课网体系课 · 共 <b>%d</b> 篇 / <b>%d</b> 章。"
        "按课程顺序排列，点章节跳转，点标题进单篇。</p>\n\n"
        "<div style='display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 6px'>\n%s\n</div>\n\n"
        % (COURSE_TITLE, len(plan), len(tops), "\n".join(nav))
    )
    body = (
        "---\ntitle: %s\nlayout: false\n---\n\n" % COURSE_TITLE
        + head
        + "\n\n".join(sections)
        + "\n"
    )
    return body, len(plan), len(tops)


def update_overview(path: str) -> str:
    text = open(path, encoding="utf-8").read()
    if "/courses/%s/" % COURSE_DIR in text:
        return "已有卡片，跳过"
    text2 = re.sub(
        r"共 <b>%d</b> 门课 / <b>%d</b> 篇笔记" % (OLD_COURSES, OLD_NOTES),
        "共 <b>%d</b> 门课 / <b>%d</b> 篇笔记" % (OLD_COURSES + 1, NEW_NOTES),
        text,
    )
    if text2 == text:
        return "计数未命中（非 27/12314），仅插卡片"
    card = (
        "  <a href='/courses/%s/' style='display:block;border:1px solid #e3e8ef;"
        "border-radius:10px;padding:14px 16px;text-decoration:none;color:inherit'>"
        "<div style='font-weight:700;font-size:16px'>%s</div>"
        "<div style='color:#888;font-size:13px;margin-top:6px'>472 篇 · 24 章 · 目录 %s</div></a>"
        % (COURSE_DIR, COURSE_TITLE, COURSE_DIR)
    )
    idx = text2.rstrip().rfind("</div>")
    text2 = text2[:idx] + card + "\n" + text2[idx:]
    open(path, "w", encoding="utf-8", newline="\n").write(text2)
    return "已更新"


def update_menu() -> str:
    text = open(THEME_CFG, encoding="utf-8").read()
    if "/courses/%s/" % COURSE_DIR in text:
        return "已有菜单，跳过"
    anchor = "  课程总览: /courses/\n"
    if anchor not in text:
        return "未找到菜单锚点，跳过"
    text = text.replace(
        anchor, anchor + "  AI Agent: /courses/%s/\n" % COURSE_DIR, 1
    )
    open(THEME_CFG, "w", encoding="utf-8", newline="\n").write(text)
    return "已更新"


def main() -> int:
    body, notes, chapters = build_course_page()
    with open(COURSE_PAGE, "w", encoding="utf-8", newline="\n") as f:
        f.write(body)
    print("课程页: %s（%d 篇 / %d 章，%d 字节）"
          % (COURSE_PAGE, notes, chapters, len(body.encode("utf-8"))))
    for p in OVERVIEWS:
        print("总览 %s: %s" % (os.path.basename(p), update_overview(p)))
    print("菜单: %s" % update_menu())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

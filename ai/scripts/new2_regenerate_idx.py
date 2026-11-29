#!/usr/bin/env python3
"""Phase C：重建 5 课进度表（0000-<cid>-博客生产进度表.md）为补写后的全量状态。

- done 判定 = target 目录中存在该课时的非 stub 文件（正文非占位符）
- 若仍有缺（stub 未写完），拒绝重建并退出（防止把占位符当完成）
- 同步拷贝到 blog/source/_posts/<cid>/（target 为真源）
"""
import json
import os
import re
import shutil

WORK = "/Users/Wang/Code/github/web-x-blog/work"
COURSES = [
    ("mksz737", "15.mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]", "提示词工程与大模型实战", "2026-11-21 09:00:00"),
    ("mksz920", "16.mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用", "RAG全栈技术", "2026-11-22 09:00:00"),
    ("mksz948", "17.mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）", "SpringAI与RAG实战", "2026-11-23 09:00:00"),
    ("mksz952", "18.mksz952-Java大模型工程能力必修课，LangChain4j入门到实践", "LangChain4j实战", "2026-11-24 09:00:00"),
    ("mksz1009", "37.mksz1009-AI时代首选数据库-PostgreSQL入门到进阶实战", "PostgreSQL", "2026-11-25 09:00:00"),
]

STUB = re.compile(r"（本节待写[：:]?正文从这句占位符之后展开）|（本节待写")


def clean_title(t):
    t = re.sub(r"\s*一手IT课程资源\+?微信\d+(\[\d+\])?\s*", "", t)
    t = re.sub(r"【网盘分享[^】]*】?", "", t)
    t = re.sub(r"_ev(?![A-Za-z0-9])", "", t)
    return t.strip(" -_+")


for cid, sdir, cat, date_base in COURSES:
    tdir = os.path.join(WORK, "target", cid)
    state = json.load(open(os.path.join(WORK, "source", sdir, f"_state_{cid}.json"), encoding="utf-8"))
    lessons = {l["handle"]: l for l in state["lessons"]}
    done = {}
    for f in sorted(os.listdir(tdir)):
        if not f.endswith(".md") or f.startswith("0000-"):
            continue
        m = re.match(r"^(\d{4})-(\d+)-(\d+)-", f)
        if not m:
            continue
        hh = f"{m.group(2)}-{m.group(3)}"
        raw = open(os.path.join(tdir, f), encoding="utf-8").read()
        if STUB.search(raw):
            print(f"{cid}: {f} 仍是占位 stub，拒绝重建")
            raise SystemExit(1)
        done.setdefault(hh, f)
    gaps = [h for h in sorted(lessons, key=lambda h: tuple(int(p) for p in h.split("-"))) if h not in done]
    if gaps:
        print(f"{cid}: 缺 {gaps}，拒绝重建")
        raise SystemExit(1)
    rows = [f"| done | {h} | {clean_title(lessons[h].get('chapter',''))} | {clean_title(lessons[h].get('title',''))} |"
            for h in sorted(lessons, key=lambda h: tuple(int(p) for p in h.split("-")))]
    idx_name = f"0000-{cid}-博客生产进度表.md"
    idx = (
        f"---\ndisableNunjucks: true\ntitle: \"{cat} 博客生产进度表 ({cid})\"\n"
        f"date: {date_base}\ncategories: [{cat}]\ntags: [{cat}]\n---\n\n"
        f"# {cat} 博客生产进度表 ({cid})\n\n"
        f"> 基准：new2 桌面包成品原件整体入库（sha256 逐篇对账 `source/{sdir}/`）；2026-11-29 素材盘（SAMSUNG/学习/1-resource）挂载后补写全部缺口，现为 **{len(done)}/{len(lessons)} 课时全覆盖**。\n"
        f"> 状态：done = 已入库；课件 code 源目录未挂载的篇目按写作规范显式声明实测口径。\n\n"
        f"| 状态 | 课时 | 章节 | 标题 |\n|---|---|---|---|\n"
        + "\n".join(rows) + "\n"
    )
    with open(os.path.join(tdir, idx_name), "w", encoding="utf-8") as fh:
        fh.write(idx)
    shutil.copy2(os.path.join(tdir, idx_name), os.path.join(WORK, "blog", "source", "_posts", cid, idx_name))
    print(f"{cid}: 进度表重建 {len(done)}/{len(lessons)} 全覆盖，已同步 blog")

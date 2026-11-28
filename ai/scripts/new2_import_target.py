#!/usr/bin/env python3
"""Phase 3 导入（v2）：桌面包 331 篇 → work/target/<id>/，补 front-matter、slug 化命名、生成进度表与导入映射。

v2 修正:
- slug: 仅保留 [A-Za-z0-9\u4e00-\u9fff] token，其余一律转 -（@「」# 等全清）
- 引号: 成对替换 "X" → 「X」（title 与正文 H1 同步，保证 title==H1）
- H1 去课时号前缀: `# 6-1 SSE...` → `# SSE...`（title/H1/文件名三处一致）
- 进度表/映射表课时标题走 clean_title（剥一手IT/微信/网盘分享/_ev 噪声）
"""
import datetime as dt
import json
import os
import re

PKG = "/Users/Wang/Desktop/new2/ai课程"
WORK = "/Users/Wang/Code/github/web-x-blog/work"
MEM = "/Users/Wang/Code/github/web-x-blog/ai/memory/new2-baseline"

COURSES = [
    ("mksz737", "15.mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]", "提示词工程与大模型实战", "2026-11-21 09:00:00"),
    ("mksz920", "16.mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用", "RAG全栈技术", "2026-11-22 09:00:00"),
    ("mksz948", "17.mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）", "SpringAI与RAG实战", "2026-11-23 09:00:00"),
    ("mksz952", "18.mksz952-Java大模型工程能力必修课，LangChain4j入门到实践", "LangChain4j实战", "2026-11-24 09:00:00"),
    ("mksz1009", "37.mksz1009-AI时代首选数据库-PostgreSQL入门到进阶实战", "PostgreSQL", "2026-11-25 09:00:00"),
]


def slug_title(t):
    toks = re.findall(r"[A-Za-z0-9\u4e00-\u9fff]+", t)
    return "-".join(toks).strip("-") or "untitled"


def clean_title(t):
    t = re.sub(r"\s*一手IT课程资源\+?微信\d+(\[\d+\])?\s*", "", t)
    t = re.sub(r"【网盘分享[^】]*】?", "", t)
    t = re.sub(r"_ev(?![A-Za-z0-9])", "", t)
    return t.strip(" -_+")


def normalize_h1(text, handle):
    """返回 (处理后全文, H1 标题)。成对替换英文双引号；H1 去课时号前缀；title==H1。"""
    m = re.search(r"^#\s+(.+)$", text, re.M)
    if not m:
        return text, None

    def pair_quotes(s):
        return re.sub(r'"([^"]*)"', r"「\1」", s)

    h1 = m.group(1).strip()
    h1_clean = re.sub(rf"^{re.escape(handle)}[\s．.\-]+", "", h1).strip() or h1
    h1_clean = pair_quotes(h1_clean)
    new_line = f"# {h1_clean}"
    new_text = text[:m.start()] + new_line + text[m.end():]
    return new_text, h1_clean


def lesson_key(handle):
    return tuple(int(p) for p in handle.split("-"))


def import_course(cid, src_dir, cat, date_base):
    tdir = os.path.join(WORK, "target", cid)
    sdir = os.path.join(WORK, "source", src_dir)
    state = json.load(open(os.path.join(sdir, f"_state_{cid}.json"), encoding="utf-8"))
    lessons = {l["handle"]: l for l in state["lessons"]}

    orig = {}
    for f in sorted(os.listdir(sdir)):
        if f.endswith(".md"):
            for hh in lessons:
                if f.startswith(hh + "-"):
                    orig[hh] = f
                    break
    n_src = len([f for f in os.listdir(sdir) if f.endswith(".md")])
    assert len(orig) == n_src, f"{cid} 文件映射不全 {len(orig)}/{n_src}"

    os.makedirs(tdir, exist_ok=True)
    handles = sorted(orig, key=lesson_key)
    map_lines, t0 = [], dt.datetime.strptime(date_base, "%Y-%m-%d %H:%M:%S")

    for i, hh in enumerate(handles):
        raw = open(os.path.join(sdir, orig[hh]), encoding="utf-8").read()
        raw, title = normalize_h1(raw, hh)
        if not title:
            title = clean_title(orig[hh][len(hh) + 1:-3])
        assert '"' not in title, f"{cid} {hh} title 残留英文双引号: {title}"
        fname = f"{i+1:04d}-{hh}-{slug_title(title)}.md"
        date = (t0 + dt.timedelta(minutes=2 * i)).strftime("%Y-%m-%d %H:%M:%S")
        fm = (f"---\ndisableNunjucks: true\ntitle: \"{title}\"\ndate: {date}\n"
              f"categories: [{cat}]\ntags: [{cat}]\n---\n\n")
        with open(os.path.join(tdir, fname), "w", encoding="utf-8") as fh:
            fh.write(fm + raw)
        l = lessons[hh]
        map_lines.append(f"{hh}\t{fname}\t{clean_title(l.get('chapter', ''))}\t{clean_title(l.get('title', ''))}")

    n = len(handles)
    gaps = [h for h in sorted(lessons, key=lesson_key) if h not in orig]
    rows = [f"| done | {h} | {clean_title(lessons[h].get('chapter', ''))} | {clean_title(lessons[h].get('title', ''))} |"
            for h in handles]
    gap_rows = [f"| 缺 | {h} | {clean_title(lessons[h].get('chapter', ''))} | {clean_title(lessons[h].get('title', ''))} |"
                for h in gaps]
    idx_name = f"0000-{cid}-博客生产进度表.md"
    idx = (
        f"---\ndisableNunjucks: true\ntitle: \"{cat} 博客生产进度表 ({cid})\"\n"
        f"date: {date_base}\ncategories: [{cat}]\ntags: [{cat}]\n---\n\n"
        f"# {cat} 博客生产进度表 ({cid})\n\n"
        f"> 基准：new2 桌面包成品原件整体入库（{n} 篇，2026-11-21 Windows 侧交接包，sha256 逐篇对账归档 `source/{src_dir}/`）。\n"
        f"> 状态：done = 已入库；缺 = 桌面包未产出（源素材在已失效的 X: 盘，按口径登记缺口不补写）。\n\n"
        f"| 状态 | 课时 | 章节 | 标题 |\n|---|---|---|---|\n"
        + "\n".join(rows + gap_rows) + "\n"
    )
    with open(os.path.join(tdir, idx_name), "w", encoding="utf-8") as fh:
        fh.write(idx)

    with open(os.path.join(MEM, f"import-map-{cid}.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(map_lines) + "\n")
    print(f"{cid}: 导入 {n} 篇 + 进度表（缺口 {len(gaps)}）-> {tdir}")
    return n, len(gaps)


total = total_gaps = 0
for cid, src_dir, cat, db in COURSES:
    n, g = import_course(cid, src_dir, cat, db)
    total += n
    total_gaps += g
print(f"\n合计 {total} 篇 + 5 进度表；缺口 {total_gaps}")

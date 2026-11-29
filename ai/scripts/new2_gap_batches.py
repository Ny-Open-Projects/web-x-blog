#!/usr/bin/env python3
"""补写 102 缺口：生成批次清单 + 在 target 预置 stub（front-matter + H1 占位）。

- NNNN 沿各课现有最大序号续排（不重排已发布文件，URL 稳定）
- title/H1 = clean_title(课时标题)；slug 与导入脚本同规则
- 日期 = 2026-11-29 分课时段块，按课时序 +2min
- 输出 ai/memory/new2-baseline/batches/<cid>-g<b>.json 与 gap-plan.txt
"""
import datetime as dt
import json
import os
import re

WORK = "/Users/Wang/Code/github/web-x-blog/work"
MEM = "/Users/Wang/Code/github/web-x-blog/ai/memory/new2-baseline"
RES = "/Volumes/SAMSUNG/学习/1-resource"

COURSES = [
    ("mksz737", "15.mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]", "提示词工程与大模型实战", "2026-11-29 09:00:00", 3),
    ("mksz920", "16.mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用", "RAG全栈技术", "2026-11-29 13:00:00", 2),
    ("mksz948", "17.mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）", "SpringAI与RAG实战", "2026-11-29 16:00:00", 1),
    ("mksz952", "18.mksz952-Java大模型工程能力必修课，LangChain4j入门到实践", "LangChain4j实战", "2026-11-29 18:00:00", 3),
    ("mksz1009", "37.mksz1009-AI时代首选数据库-PostgreSQL入门到进阶实战", "PostgreSQL", "2026-11-29 22:00:00", 2),
]


def slug_title(t):
    toks = re.findall(r"[A-Za-z0-9\u4e00-\u9fff]+", t)
    return "-".join(toks).strip("-") or "untitled"


def clean_title(t):
    t = re.sub(r"\s*一手IT课程资源\+?微信\d+(\[\d+\])?\s*", "", t)
    t = re.sub(r"【网盘分享[^】]*】?", "", t)
    t = re.sub(r"_ev(?![A-Za-z0-9])", "", t)
    return t.strip(" -_+")


total = 0
for cid, sdir, cat, date_base, nb in COURSES:
    tdir = os.path.join(WORK, "target", cid)
    state = json.load(open(os.path.join(WORK, "source", sdir, f"_state_{cid}.json"), encoding="utf-8"))
    lessons = {l["handle"]: l for l in state["lessons"]}
    # done 判定：target 文件名 NNNN-章-课- 形式
    done = set()
    max_seq = 0
    for f in os.listdir(tdir):
        if not f.endswith(".md") or f.startswith("0000-"):
            continue
        m = re.match(r"^(\d{4})-(\d+)-(\d+)-", f)
        if m:
            done.add(f"{m.group(2)}-{m.group(3)}")
            max_seq = max(max_seq, int(m.group(1)))
    gaps = sorted((h for h in lessons if h not in done), key=lambda h: tuple(int(p) for p in h.split("-")))
    per = (len(gaps) + nb - 1) // nb
    t0 = dt.datetime.strptime(date_base, "%Y-%m-%d %H:%M:%S")
    for b in range(nb):
        chunk = gaps[b * per:(b + 1) * per]
        if not chunk:
            continue
        entries = []
        for i, hh in enumerate(chunk):
            l = lessons[hh]
            title = clean_title(l.get("title", ""))
            seq = max_seq + 1 + b * per + i
            fname = f"{seq:04d}-{hh}-{slug_title(title)}.md"
            date = (t0 + dt.timedelta(minutes=2 * (b * per + i))).strftime("%Y-%m-%d %H:%M:%S")
            fm = (f"---\ndisableNunjucks: true\ntitle: \"{title}\"\ndate: {date}\n"
                  f"categories: [{cat}]\ntags: [{cat}]\n---\n\n")
            audio = l.get("audio", "").replace("X:\\学习\\AI\\done\\1-resource\\", RES + "/").replace("\\", "/")
            vision = l.get("vision", "").replace("X:\\学习\\AI\\done\\1-resource\\", RES + "/").replace("\\", "/")
            stub = fm + f"# {title}\n\n（本节待写：正文从这句占位符之后展开）\n"
            with open(os.path.join(tdir, fname), "w", encoding="utf-8") as fh:
                fh.write(stub)
            entries.append({"handle": hh, "file": fname, "title": title,
                            "chapter": clean_title(l.get("chapter", "")), "audio": audio, "vision": vision})
        json.dump({"cid": cid, "gap_batch": b + 1, "entries": entries},
                  open(f"{MEM}/batches/{cid}-g{b+1}.json", "w"), ensure_ascii=False, indent=1)
        total += len(entries)
        print(f"{cid}-g{b+1}: {len(entries)} 篇 ({entries[0]['handle']}~{entries[-1]['handle']}, 序号 {entries[0]['file'][:4]}~{entries[-1]['file'][:4]})")
print(f"\n合计 {total} 篇 stub + 11 批清单")

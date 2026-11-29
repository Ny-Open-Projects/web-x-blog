#!/usr/bin/env python3
"""补写前置：把 102 个缺口课时映射到 SAMSUNG 素材盘（audio/vision），核存在性。

输出 ai/memory/new2-baseline/gap-material-<id>.txt: handle -> audio/vision 路径与可用性
"""
import json
import os

RES = "/Volumes/SAMSUNG/学习/1-resource"
OUT = "/Users/Wang/Code/github/web-x-blog/ai/memory/new2-baseline"
TARGET = "/Users/Wang/Code/github/web-x-blog/work/target"

COURSES = {
    "mksz1009": ("37.mksz1009-AI时代首选数据库-PostgreSQL入门到进阶实战",
                 "mksz1009 - AI 时代首选数据库--PostgreSQL 入门到进阶实战"),
    "mksz737": ("15.mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]",
                "mksz737-AI人人必修-提示词工程+大模型多场景实战[完结]"),
    "mksz920": ("16.mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用",
                "mksz920-RAG全栈技术从基础到精通 ，打造高精准AI应用"),
    "mksz948": ("17.mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）",
                "mksz948-LLM大模型智能引擎实战--SpringAI+RAG+MCP+实时搜索（13章完结）"),
    "mksz952": ("18.mksz952-Java大模型工程能力必修课，LangChain4j入门到实践",
                "mksz952-Java大模型工程能力必修课，LangChain4j入门到实践"),
}


def gap_handles(cid, sdir):
    state = json.load(open(os.path.join("/Users/Wang/Code/github/web-x-blog/work/source", sdir, f"_state_{cid}.json"), encoding="utf-8"))
    done = set()
    for f in os.listdir(os.path.join(TARGET, cid)):
        if f.endswith(".md"):
            for l in state["lessons"]:
                if f.startswith(f"{l['handle']:0>4}-" if False else ""):
                    pass
    # done 判定：target 文件名含 -<handle>- 段（跳过 0000 进度表）
    for f in os.listdir(os.path.join(TARGET, cid)):
        if not f.endswith(".md") or f.startswith("0000-"):
            continue
        parts = f.split("-")
        # 形如 NNNN-章-课-标题，取第 2、3 段
        if len(parts) >= 3:
            done.add(f"{parts[1]}-{parts[2]}")
    return state, {l["handle"]: l for l in state["lessons"] if l["handle"] not in done}


for cid, (sdir, rdir) in COURSES.items():
    state, gaps = gap_handles(cid, sdir)
    lines, ok_a = [], 0
    for hh, l in sorted(gaps.items(), key=lambda x: tuple(int(p) for p in x[0].split("-"))):
        audio = l.get("audio", "").replace("X:\\学习\\AI\\done\\1-resource\\", RES + "/").replace("\\", "/")
        vision = l.get("vision", "").replace("X:\\学习\\AI\\done\\1-resource\\", RES + "/").replace("\\", "/")
        a_ok = os.path.isfile(audio) and os.path.getsize(audio) > 200
        v_ok = os.path.isfile(vision) and os.path.getsize(vision) > 200
        ok_a += a_ok and v_ok
        lines.append(f"{hh}\t{'A' if a_ok else 'a'}{'V' if v_ok else 'v'}\t{audio if a_ok else audio + ' [缺]'}\t{vision if v_ok else vision + ' [缺]'}")
    report = f"{cid}: 缺口 {len(gaps)} 课时, 素材 A+V 齐全 {ok_a}, 素材缺失 {len(gaps) - ok_a}"
    print(report)
    with open(os.path.join(OUT, f"gap-material-{cid}.txt"), "w", encoding="utf-8") as fh:
        fh.write(report + "\n" + "\n".join(lines) + "\n")

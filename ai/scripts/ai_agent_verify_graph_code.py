#!/usr/bin/env python3
"""验证：现有成品 blog 的代码块，是否来自 graph 关联的代码资源源码。

判据（行覆盖率）：成品代码块的有效行，有多少能在该讲 uses_resource 关联的
代码源码有效行集合中找到。核心逻辑行应 100% 命中；允许差异为
(1) 人名等字面量替换（转写稿内部不一致）；(2) 环境变量模板 / 运行命令。

用法：
  python3 ai_agent_verify_graph_code.py --lesson 5-1-7
  python3 ai_agent_verify_graph_code.py --sample 30
"""
import argparse
import json
import os
from collections import defaultdict

ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
CODE_ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】/代码+PDF课件+电子书"
)
GRAPH = os.path.join(ROOT, "graph", "knowledge_graph.json")
LEDGER = os.path.join(ROOT, "graph", "code_ledger.json")


def effective_lines(s):
    s = s.replace("\r\n", "\n").replace("\r", "\n")
    out = []
    for line in s.split("\n"):
        t = line.strip()
        if not t or t.startswith("#") or t in ('"""', "'''"):
            continue
        out.append(t)
    return out


def load_graph():
    return json.load(open(GRAPH, encoding="utf-8"))


def build_code_sources(graph):
    resmap = {n["id"]: n for n in graph["nodes"] if n["type"] == "resource"}
    out = defaultdict(set)
    for e in graph["edges"]:
        if e.get("rel") != "uses_resource":
            continue
        rid = e["to"]
        if resmap.get(rid, {}).get("cat") != "代码":
            continue
        rel = rid[4:] if rid.startswith("RES:") else rid
        path = os.path.join(CODE_ROOT, rel)
        if os.path.exists(path):
            out[e["from"].replace("LESSON:", "")].add(path)
    return out


def verify_lesson(lid, ledger, sources):
    blocks = ledger.get(lid, {}).get("blocks", [])
    if not blocks:
        return {"lesson": lid, "blocks": 0, "status": "NO_CODE"}
    corpus = set()
    for p in sources.get(lid, []):
        try:
            with open(p, encoding="utf-8", errors="replace") as f:
                corpus.update(effective_lines(f.read()))
        except Exception:
            pass
    detail, tot_hit, tot_lines = [], 0, 0
    for b in blocks:
        lines = effective_lines(b["code"])
        if not lines:
            continue
        hit = sum(1 for l in lines if l in corpus)
        tot_hit += hit
        tot_lines += len(lines)
        detail.append({"idx": b["idx"], "hit": hit, "lines": len(lines),
                       "rate": hit / len(lines)})
    rate = tot_hit / tot_lines if tot_lines else 1.0
    return {"lesson": lid, "blocks": len(blocks), "hit": tot_hit,
            "lines": tot_lines, "rate": rate,
            "status": "OK" if rate >= 0.7 else "LOW",
            "detail": detail, "sources": len(sources.get(lid, []))}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lesson")
    ap.add_argument("--sample", type=int, default=0)
    ap.add_argument("--all", action="store_true")
    args = ap.parse_args()

    graph = load_graph()
    ledger = json.load(open(LEDGER, encoding="utf-8"))
    sources = build_code_sources(graph)
    print(f"图谱代码资源：{sum(len(v) for v in sources.values())} 条关联 / "
          f"{len(sources)} 讲有可读取源码")

    if args.lesson:
        r = verify_lesson(args.lesson, ledger, sources)
        print(f"\n讲次 {args.lesson}: {r['status']} 行覆盖 "
              f"{r.get('hit',0)}/{r.get('lines',0)} = {r.get('rate',0)*100:.0f}% "
              f"（源码 {r.get('sources',0)} 份）")
        for d in r.get("detail", []):
            print(f"  块idx={d['idx']}: {d['hit']}/{d['lines']} = {d['rate']*100:.0f}%")
        return 0 if r["status"] in ("OK", "NO_CODE") else 1

    ids = sorted(ledger) if args.all else (sorted(ledger)[:args.sample]
                 if args.sample else ["5-1-7", "5-1-8", "5-2-7", "13-1-7", "2-2-4"])
    results = [verify_lesson(lid, ledger, sources) for lid in ids]
    with_code = [r for r in results if r["blocks"] > 0]
    ok = [r for r in with_code if r["status"] == "OK"]
    low = [r for r in with_code if r["status"] == "LOW"]
    print(f"\n验证 {len(results)} 讲（有代码 {len(with_code)}）")
    print(f"达标(≥70%) {len(ok)} / 偏低 {len(low)}")
    for r in with_code:
        print(f"  {r['lesson']}: {r['hit']}/{r['lines']} = {r['rate']*100:.0f}% {r['status']}")
    return 0 if not low else 1


if __name__ == "__main__":
    raise SystemExit(main())

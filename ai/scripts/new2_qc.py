#!/usr/bin/env python3
"""Phase 3 QC 机检：target 5 门新课全量机检。

检查项: front-matter 完整 / title 与 H1 一致 / CJK 字数(去代码块) / 广告噪声 /
        围栏配对 / mermaid 块 / 文件名字符集 / 弯引号计数
输出: ai/memory/new2-baseline/qc-phase3.md
"""
import glob
import json
import os
import re
import sys

WORK = "/Users/Wang/Code/github/web-x-blog/work"
OUT = "/Users/Wang/Code/github/web-x-blog/ai/memory/new2-baseline/qc-phase3.md"
CATS = {
    "mksz737": "提示词工程与大模型实战",
    "mksz920": "RAG全栈技术",
    "mksz948": "SpringAI与RAG实战",
    "mksz952": "LangChain4j实战",
    "mksz1009": "PostgreSQL",
}
NAME_RE = re.compile(r"^[0-9A-Za-z\u4e00-\u9fff._-]+\.md$")
NOISE = re.compile(r"一手IT|2268731|网盘分享|wpfx|微信号|_ev(?![A-Za-z0-9])")
FENCE = re.compile(r"^```", re.M)

issues, short_articles, stats = [], [], []
for cid, cat in CATS.items():
    tdir = os.path.join(WORK, "target", cid)
    files = sorted(f for f in os.listdir(tdir) if f.endswith(".md"))
    for f in files:
        p = os.path.join(tdir, f)
        raw = open(p, encoding="utf-8").read()
        # 1 文件名
        if not NAME_RE.match(f):
            issues.append(f"[{cid}] 文件名字符集异常: {f}")
        # 2 front-matter
        m = re.match(r"^---\ndisableNunjucks: true\ntitle: \"(.+)\"\ndate: (\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\ncategories: \[(.+)\]\ntags: \[(.+)\]\n---\n", raw)
        if not m:
            issues.append(f"[{cid}] front-matter 不合规范: {f}")
            continue
        title, date, fcats, ftags = m.group(1), m.group(2), m.group(3), m.group(4)
        if fcats != cat or ftags != cat:
            issues.append(f"[{cid}] categories/tags 不符: {f} ({fcats}/{ftags})")
        # 3 title 与正文 H1
        h1 = re.search(r"^#\s+(.+)$", raw[m.end():], re.M)
        if not h1:
            issues.append(f"[{cid}] 正文无 H1: {f}")
        elif title != h1.group(1).strip():
            issues.append(f"[{cid}] title≠H1: {f}")
        # 4 正文（去 front-matter）
        body = raw[m.end():] if m else raw
        ncode = len(re.findall(r"^```", body, re.M))
        # 围栏状态机：开围栏记长度，只有 ≥ 该长度的纯反引号行能闭合（内层短围栏为字面量）
        fence = None
        for line in body.splitlines():
            fm2 = re.match(r"^(`{3,})\s*(\S*)", line)
            if fm2:
                tok, info = fm2.group(1), fm2.group(2)
                if fence is None:
                    fence = len(tok)
                elif len(tok) >= fence and not info:
                    fence = None
        if fence is not None:
            issues.append(f"[{cid}] 围栏未闭合: {f}")
        n_mermaid = len(re.findall(r"^```mermaid", body, re.M))
        stripped = re.sub(r"```.*?```", "", body, flags=re.S)
        cjk = len(re.findall(r"[\u4e00-\u9fff]", stripped))
        stats.append((cid, f, cjk, n_mermaid, ncode // 2))
        if cjk < 1200:
            short_articles.append(f"[{cid}] {f} CJK={cjk}")
        # 5 噪声
        hits = NOISE.findall(body)
        if hits:
            issues.append(f"[{cid}] 广告噪声 {hits}: {f}")
        # 6 弯引号
        n_curly = body.count("\u201c") + body.count("\u201d") + body.count("\u2018") + body.count("\u2019")

    print(f"{cid}: {len(files)} 篇")

per_course = {}
for cid, f, cjk, nm, nc in stats:
    per_course.setdefault(cid, []).append(cjk)
report = ["# Phase 3 QC 机检报告（导入基准）", "",
          "| 课程 | 篇数 | CJK 中位 | CJK 最小 | mermaid 块 |", "|---|---|---|---|---|"]
for cid in CATS:
    a = sorted(per_course.get(cid, []))
    report.append(f"| {cid} | {len(a)} | {a[len(a)//2] if a else 0} | {a[0] if a else 0} | "
                  f"{sum(1 for c, f, k, nm, nc in stats if c == cid and nm > 0)} |")
report += ["", f"## 问题 {len(issues)} 处"] + [f"- {i}" for i in issues] if issues else ["", "## 问题 0 处 ✅"]
report += ["", f"## 字数 <1200 扩写名单 {len(short_articles)} 篇"] + [f"- {s}" for s in short_articles]
open(OUT, "w", encoding="utf-8").write("\n".join(report) + "\n")
print(f"\n问题 {len(issues)} / 短文 {len(short_articles)} -> {OUT}")
for i in issues[:20]:
    print(" -", i)
sys.exit(0)

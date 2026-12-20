#!/usr/bin/env python3
"""对隔离构建产出的文章 HTML 做全量内容检查（配合 hexo_iso_build.py --keep 使用）。

    python3 ai/scripts/py27/hexo_page_check.py [镜像站 public 目录]   默认 /tmp/py27-iso/public

检查项：
- 每篇稿件正好有一个文章页，<title> 和正文 H3 都带 [编号]
- 正文（去掉代码块与行内代码之后）没有未渲染的 ** 、{{ / {% 、Nunjucks 报错字样
- 源文件里的围栏代码块数与页面里的代码块数对得上（mermaid 另计）
- 带 disableNunjucks 的卡，代码里的 {{ / {% 原样保留
退出码：0 全部通过；1 有失败。
"""
import re
import sys
from pathlib import Path

ROOT = Path("/Users/Wang/Code/github/web-x-blog")
POSTS = ROOT / "work/blog/source/_posts/py-interview-3000"
PUBLIC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/tmp/py27-iso/public")


def strip_code(html):
    html = re.sub(r"<figure class=\"highlight[^>]*>.*?</figure>", "", html, flags=re.S)
    html = re.sub(r"<pre\b.*?</pre>", "", html, flags=re.S)
    return re.sub(r"<code\b.*?</code>", "", html, flags=re.S)


def article(html):
    m = re.search(r"class=\"article-entry\"[^>]*>(.*?)(?:<footer\b|class=\"article-footer\")", html, re.S)
    return m.group(1) if m else html


def main():
    stats = {"pages": 0, "no_page": 0, "title": 0, "h3": 0, "raw_mark": 0, "braces": 0,
             "code_mismatch": 0, "nj_lost": 0, "code_total_src": 0, "code_total_html": 0}
    ex = {}
    pages = {}
    for p in PUBLIC.glob(f"*/*/*/{POSTS.name}/*/index.html"):
        pages.setdefault(p.parent.name, []).append(p)
    for src in sorted(POSTS.glob("*.md")):
        text = src.read_text(encoding="utf-8")
        qid = src.name.split("-")[0]
        found = pages.get(src.stem, [])
        if len(found) != 1:
            stats["no_page"] += 1
            ex.setdefault("no_page", f"{src.stem}: {len(found)} 个页面")
            continue
        html = found[0].read_text(encoding="utf-8")
        stats["pages"] += 1
        t = re.search(r"<title>(.*?)</title>", html, re.S)
        if not t or f"[{qid}]" not in t.group(1):
            stats["title"] += 1
            ex.setdefault("title", f"{qid}: {t.group(1)[:60] if t else '无 title'}")
        body = article(html)
        if not re.search(r"<h3[^>]*>\s*" + re.escape(qid) + r" · ", body):
            stats["h3"] += 1
            ex.setdefault("h3", qid)
        plain = strip_code(body)
        if "**" in plain:
            stats["raw_mark"] += 1
            if "raw_mark" not in ex or len(ex["raw_mark"]) < 4000:
                i = plain.index("**")
                ex["raw_mark"] = ex.get("raw_mark", "") + f"\n  {qid}: …{plain[max(0, i - 40):i + 30]}…"
        if "{{" in plain or "{%" in plain or "Nunjucks" in plain or "(numeral)" in plain:
            stats["braces"] += 1
            ex.setdefault("braces", qid)
        n_src = len(re.findall(r"^[ \t]*(?:`{3,}|~{3,})", text, re.M)) // 2
        n_html = len(re.findall(r"<figure class=\"highlight", html)) + len(re.findall(r"<pre\b", html))
        stats["code_total_src"] += n_src
        stats["code_total_html"] += n_html
        if n_html < n_src:
            stats["code_mismatch"] += 1
            ex.setdefault("code_mismatch", f"{qid}: 源 {n_src} 块，页面 {n_html} 块")
        if "disableNunjucks" in text[:600]:
            raw_code = re.sub(r"<figure class=\"highlight[^>]*>(.*?)</figure>", r"\1", html, flags=re.S)
            if "{{" not in raw_code and "{%" not in raw_code:
                stats["nj_lost"] += 1
                ex.setdefault("nj_lost", qid)
    print(stats)
    for k, v in ex.items():
        print(f"  [{k}] {v}")
    bad = sum(stats[k] for k in ("no_page", "title", "h3", "raw_mark", "braces", "code_mismatch", "nj_lost"))
    print("RESULT", "PASS" if not bad else f"FAIL({bad})")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())

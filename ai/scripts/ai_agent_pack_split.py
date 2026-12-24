#!/usr/bin/env python3
"""把素材包拆成小片 + 蒸馏冗余段，解决单篇素材撑爆上下文的根因。

背景：单篇素材包 60~100KB，一次性 Read 会触发 tool 落盘并只回 2047 字节预览，
助手实际没看到全文却以为看全了，串行几篇必然中断。

本脚本做三件事（对应素材包四段）：

1. 切分：口播稿 / 画面稿按空行边界切成 --chunk-kb 一片的小文件，每片可安全整读。
2. 蒸馏账本：账本段 13~18KB 正文用不上全文。账本代码块由
   ai_agent_inject_ledger.py 按 idx 原样注入，人只需知道「每块是什么」。
   故出 brief（结构骨架：声明 / 类型 / 注释 / 行号）+ 每块独立小文件供按需精读。
3. 蒸馏转写：asr 原始转写与口播稿是同一段话的两个版本，体积却相近，
   逐字读等于读两遍。只保留它的唯一价值：术语词表（供纠正错别字）。

用法：
  python3 ai_agent_pack_split.py --stats 8-1-12 8-1-13      # 只看体积，定批大小
  python3 ai_agent_pack_split.py 8-1-12                     # 切分到 /tmp/ai_agent_packs_split/8-1-12/
  python3 ai_agent_pack_split.py 8-1-12 --chunk-kb 6 --force
  python3 ai_agent_pack_split.py 8-1-12 --keep-asr           # 保 asr 全文（默认只出词表）
"""
import argparse
import os
import re

SRC_DEFAULT = "/tmp/ai_agent_packs_auto"
OUT_DEFAULT = "/tmp/ai_agent_packs_split"

SECTION_KEYS = [
    ("audio", "口播稿"),
    ("video", "画面稿"),
    ("asr", "转写"),
    ("ledger", "账本"),
]

# 结构骨架识别：Python / TypeScript / SQL / 注释
SKEL_RES = [
    re.compile(r"^\s*(?:@\w+|class\s+\w+|(?:async\s+)?def\s+\w+|from\s+\S+\s+import\s+.+|import\s+\S+)"),
    re.compile(r"^\s*(?:export\s+(?:default\s+)?(?:type|interface|enum|const|let|var|function|class|async)"
               r"|const\s+\w+\s*[:=]|let\s+\w+\s*=|var\s+\w+\s*="
               r"|function\s+\w+|interface\s+\w+|type\s+\w+\s*=|async\s+function)"),
    re.compile(r"^\s*(?:CREATE|ALTER|DROP|INSERT|SELECT|UPDATE)\b", re.I),
]
CMT_RE = re.compile(r"^\s*(?://|#|/\*|\*\s|\*)")
DEF_RE = re.compile(r"^\s*(?:async\s+def|def|class)\s+(\w+)")
TS_NAME_RE = re.compile(
    r"^\s*(?:export\s+(?:default\s+)?)?(?:const|let|var|function|class|interface|type|enum)\s+(\w+)")
IMPORT_RE = re.compile(r"^\s*(?:import\s+\S|from\s+\S+\s+import\s+)")
TOKEN_RE = re.compile(r"[A-Za-z][A-Za-z0-9_.\-]{2,}")


def split_sections(text):
    """按 '## ' 二级标题切段，返回 (头部, [(标题, 正文)])。"""
    head, cur_title, buf, out = [], None, [], []
    for ln in text.split("\n"):
        if ln.startswith("## "):
            if cur_title is not None:
                out.append((cur_title, "\n".join(buf).strip("\n")))
            else:
                head = buf
            cur_title, buf = ln[3:].strip(), []
        else:
            buf.append(ln)
    if cur_title is not None:
        out.append((cur_title, "\n".join(buf).strip("\n")))
    return "\n".join(head).strip("\n"), out


def classify(title):
    for key, needle in SECTION_KEYS:
        if needle in title:
            return key
    return "other"


def chunk_by_bytes(text, limit=6144):
    """按空行边界切块，单块尽量不超过 limit 字节。"""
    if len(text.encode("utf-8")) <= limit:
        return [text]
    paras = re.split(r"\n{2,}", text)
    chunks, buf, size = [], [], 0
    for p in paras:
        pb = len(p.encode("utf-8"))
        if buf and size + pb > limit:
            chunks.append("\n\n".join(buf))
            buf, size = [p], pb
        elif pb > limit:  # 单段超限：按行硬切
            if buf:
                chunks.append("\n\n".join(buf))
                buf, size = [], 0
            cur = []
            for ln in p.split("\n"):
                if cur and size + len(ln.encode("utf-8")) > limit:
                    chunks.append("\n".join(cur))
                    cur, size = [], 0
                cur.append(ln)
                size += len(ln.encode("utf-8")) + 1
            if cur:
                chunks.append("\n".join(cur))
        else:
            buf.append(p)
            size += pb
    if buf:
        chunks.append("\n\n".join(buf))
    return chunks


def parse_ledger(text):
    """账本段 -> [dict(idx, lang, sha, code, start)]"""
    blocks, cur, in_fence = [], None, False
    for ln in text.split("\n"):
        m = re.match(r"^### 块 idx=(\d+) lang=(\S+) sha=(\S+)", ln.strip())
        if m:
            cur = {"idx": m.group(1), "lang": m.group(2), "sha": m.group(3),
                   "code": [], "start": ln.strip()}
            in_fence = False
            blocks.append(cur)
            continue
        if cur is None:
            continue
        if ln.startswith("```"):
            if not in_fence:
                in_fence = True
                continue
            in_fence = False
            cur = None
            continue
        if in_fence:
            cur["code"].append(ln)
    for b in blocks:
        b["code"] = "\n".join(b["code"])
        b["lines"] = len(b["code"].split("\n"))
        b["bytes"] = len(b["code"].encode("utf-8"))
    return blocks


def skeleton(b, max_lines=18, max_chars=120):
    """单块骨架：优先声明行，大文件丢掉 import 样板，保留行号便于定位。"""
    lines = b["code"].split("\n")
    big = len(lines) > 40
    keep, seen_import = [], 0
    for i, ln in enumerate(lines, 1):
        s = ln.rstrip()
        if not s.strip():
            continue
        is_import = bool(IMPORT_RE.match(s))
        if is_import and big:
            continue  # 大文件 import 几十行，占满预算却无信息量
        if is_import:
            seen_import += 1
            if seen_import > 4:
                continue
        if CMT_RE.match(s) or any(r.match(s) for r in SKEL_RES):
            if len(s) > max_chars:
                s = s[:max_chars] + "..."
            keep.append(("L%d: %s" % (i, s)) if big else s)
        if len(keep) >= max_lines:
            keep.append("... 其余 %d 行见 40-blocks/" % max(0, len(lines) - i))
            break
    if not keep:  # 纯数据 / 纯表达式块：退化为前几行
        for i, ln in enumerate(lines, 1):
            if ln.strip():
                keep.append("L%d: %s" % (i, ln.strip()[:max_chars]))
            if len(keep) >= 6:
                break
    return keep


def brief_one(b):
    names = []
    for l in b["code"].split("\n"):
        m = DEF_RE.match(l) or TS_NAME_RE.match(l)
        if m:
            names.append(m.group(1))
        if len(names) >= 10:
            break
    return {
        "idx": b["idx"], "lang": b["lang"], "lines": b["lines"], "bytes": b["bytes"],
        "names": names, "hint": skeleton(b),
    }


def term_hints(text, limit=140):
    """asr 词表：抽 ASCII 术语按频次排序，等价于「原转写里出现过哪些英文词」。"""
    freq = {}
    for m in TOKEN_RE.finditer(text):
        w = m.group(0)
        if w.lower() in {"the", "and", "for", "you", "that", "this", "with", "are", "was"}:
            continue
        freq[w] = freq.get(w, 0) + 1
    items = sorted(freq.items(), key=lambda kv: (-kv[1], kv[0]))[:limit]
    return items


def write(path, content):
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)
    return path


def emit(outdir, lid, meta, parts, chunk_kb, keep_asr):
    os.makedirs(outdir, exist_ok=True)
    written = [write(os.path.join(outdir, "00-meta.md"), meta)]
    name_map = {"audio": "10-audio", "video": "20-video", "asr": "30-asr"}
    for key, title, body in parts:
        if key == "ledger":
            continue
        if key == "asr" and not keep_asr:
            continue
        if key not in name_map:
            continue
        chunks = chunk_by_bytes(body, chunk_kb * 1024)
        for i, ch in enumerate(chunks, 1):
            suffix = "" if len(chunks) == 1 else "-%02d" % i
            p = os.path.join(outdir, name_map[key] + suffix + ".md")
            written.append(write(p, "# %s %s（%d/%d）\n\n%s\n" % (title, lid, i, len(chunks), ch)))
    return written


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("lessons", nargs="+")
    ap.add_argument("--src", default=SRC_DEFAULT)
    ap.add_argument("--out", default=OUT_DEFAULT)
    ap.add_argument("--chunk-kb", type=int, default=6)
    ap.add_argument("--stats", action="store_true")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--keep-asr", action="store_true")
    args = ap.parse_args()

    rows = []
    for lid in args.lessons:
        pack = os.path.join(args.src, lid + ".md")
        if not os.path.exists(pack):
            print("[MISSING] %s" % pack)
            continue
        text = open(pack, encoding="utf-8").read()
        head, secs = split_sections(text)
        parts = [(classify(t), t, b) for t, b in secs]
        by_key = {}
        for k, t, b in parts:
            by_key.setdefault(k, (t, b))
        ledger_text = by_key.get("ledger", ("", ""))[1]
        asr_text = by_key.get("asr", ("", ""))[1]
        blocks = parse_ledger(ledger_text) if ledger_text else []
        briefs = [brief_one(b) for b in blocks]
        brief_md = "# 账本骨架 %s（代码块共 %d 个，正文引用 @@BLOCK:idx@@）\n\n" % (lid, len(blocks))
        brief_md += "| idx | lang | 行数 | 字节 | 主要符号 |\n| --- | --- | --- | --- | --- |\n"
        for b in briefs:
            brief_md += "| %s | %s | %d | %d | %s |\n" % (
                b["idx"], b["lang"], b["lines"], b["bytes"], ", ".join(b["names"]) or "-")
        for b in briefs:
            brief_md += "\n### idx=%s lang=%s 行数=%d\n\n```text\n%s\n```\n" % (
                b["idx"], b["lang"], b["lines"], "\n".join(b["hint"]))
        terms = term_hints(asr_text) if asr_text else []
        term_md = "# asr 术语表 %s（原转写 %d 字节，仅供校对英文拼写，不是正文来源）\n\n" % (
            lid, len(asr_text.encode("utf-8")))
        term_md += "、".join("%s×%d" % (w, c) if c > 1 else w for w, c in terms) + "\n"

        audio_b = len(by_key.get("audio", ("", ""))[1].encode("utf-8"))
        video_b = len(by_key.get("video", ("", ""))[1].encode("utf-8"))
        ledger_b = len(ledger_text.encode("utf-8"))
        rows.append((lid, len(text.encode("utf-8")), audio_b, video_b,
                     len(asr_text.encode("utf-8")), ledger_b, len(brief_md.encode("utf-8")),
                     len(blocks)))

        if args.stats:
            continue
        outdir = os.path.join(args.out, lid)
        if os.path.isdir(outdir) and not args.force:
            print("[SKIP] %s 已存在（--force 覆盖）" % outdir)
            continue
        meta = head + "\n\n---\n\n## 读取预算\n\n| 段 | 原字节 | 处置 |\n| --- | --- | --- |\n"
        meta += "| 口播稿 audio | %d | 切片整读（正文主来源） |\n" % audio_b
        meta += "| 画面稿 video | %d | 切片整读 |\n" % video_b
        meta += "| 原转写 asr | %d | 只出术语表，不逐字读 |\n" % len(asr_text.encode("utf-8"))
        meta += "| 账本 ledger | %d | 只读骨架，代码按 idx 注入 |\n" % ledger_b
        meta += "\n账本块数 %d，idx 列表 %s（写正文引用 @@BLOCK:idx@@，缺号禁用）\n" % (
            len(blocks), ",".join(b["idx"] for b in blocks))
        meta += "\n读取顺序：00-meta -> 10-audio* -> 20-video* -> 40-ledger-brief -> 30-asr-terms\n"
        written = emit(outdir, lid, meta, parts, args.chunk_kb, args.keep_asr)

        bp = write(os.path.join(outdir, "40-ledger-brief.md"), brief_md)
        tp = write(os.path.join(outdir, "30-asr-terms.md"), term_md)
        written += [bp, tp]
        bdir = os.path.join(outdir, "40-blocks")
        os.makedirs(bdir, exist_ok=True)
        for b in blocks:
            written.append(write(os.path.join(bdir, "idx-%s.%s.md" % (b["idx"], b["lang"])),
                                 b["start"] + "\n\n```%s\n%s\n```\n" % (b["lang"], b["code"])))
        payable = sum(len(open(p, encoding="utf-8").read().encode("utf-8"))
                      for p in written if "40-blocks" not in p)
        print("[OK] %s -> %s（必读 %dKB / 原 %dKB，账本 %d 块）" % (
            lid, outdir, payable // 1024, len(text.encode("utf-8")) // 1024, len(blocks)))

    if rows:
        print("\n讲次\t原KB\taudio\tvideo\tasr\tledger\tbrief\t块数")
        for r in rows:
            print("%s\t%d\t%d\t%d\t%d\t%d\t%d\t%d" % (r[0], r[1] // 1024, r[2] // 1024,
                  r[3] // 1024, r[4] // 1024, r[5] // 1024, r[6] // 1024, r[7]))


if __name__ == "__main__":
    main()

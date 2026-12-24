#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""素材包流式读取器（游标推进，单次读取有上限，永不整读）。

背景：素材包 60~100KB，一次性 Read 会触发 "Output too large" 截断，
助手误以为读全，导致正文缺料或编造。本工具用字节游标分片推进，
每次只吐 <= --chunk-kb 的内容，并打印进度，保证不整读、不中断。

子命令：
  plan  <file>                     只列结构（段落/行数/字节），不吐正文
  next  <file>                     吐下一片（默认 6KB），游标自动前进
  peek  <file> --offset N          从指定字节位置看一片，不动游标
  reset <file>                     游标归零
  terms <file>                     抽英文标识符术语表（用于校正 ASR 噪声）
  grep  <file> --pat REGEX         只回命中行（带行号），用于定位

用法示例：
  python3 ai_agent_stream_read.py plan  /tmp/ai_agent_packs_auto/8-1-12.md
  python3 ai_agent_stream_read.py next  /tmp/ai_agent_packs_auto/8-1-12.md
  python3 ai_agent_stream_read.py next  /tmp/ai_agent_packs_auto/8-1-12.md --chunk-kb 4
  python3 ai_agent_stream_read.py terms /tmp/ai_agent_packs_auto/8-1-12.md

游标文件：<file>.cursor（与素材包同目录，纯文本存字节偏移）。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys

HEAD_RE = re.compile(r"^##\s+(.+?)\s*$", re.M)
TOKEN_RE = re.compile(r"[A-Za-z][A-Za-z0-9_]{2,}(?:\.[A-Za-z0-9_]+)*")
CJK_RE = re.compile(r"[\u4e00-\u9fff]")
STOP = {
    "the", "and", "for", "with", "this", "that", "from", "you", "are", "not",
    "but", "can", "will", "have", "has", "was", "were", "our", "its", "his",
    "her", "they", "them", "then", "than", "into", "out", "off", "all", "any",
    "one", "two", "how", "why", "what", "when", "which", "who", "use", "used",
    "using", "also", "just", "like", "get", "set", "new", "now", "see", "let",
    "here", "there", "some", "such", "only", "very", "more", "most", "much",
    "make", "made", "need", "want", "know", "say", "said", "yes", "okay",
}


def cursor_path(path: str) -> str:
    return path + ".cursor"


def read_cursor(path: str) -> int:
    cp = cursor_path(path)
    if not os.path.exists(cp):
        return 0
    try:
        with open(cp, "r", encoding="utf-8") as f:
            return max(0, int((f.read() or "0").strip() or 0))
    except (ValueError, OSError):
        return 0


def write_cursor(path: str, offset: int) -> None:
    with open(cursor_path(path), "w", encoding="utf-8") as f:
        f.write(str(offset))


def trim_utf8_tail(buf: bytes) -> bytes:
    """截掉末尾不完整的多字节序列，保证 decode 不产生乱码。"""
    for cut in range(0, 4):
        if not buf:
            return buf
        try:
            buf[: len(buf) - cut].decode("utf-8")
            return buf[: len(buf) - cut]
        except UnicodeDecodeError:
            continue
    return buf


def file_size(path: str) -> int:
    return os.path.getsize(path)


def cmd_plan(args) -> int:
    path = args.file
    total = file_size(path)
    rows = []
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        text = f.read()
    marks = [(m.start(), m.group(1)) for m in HEAD_RE.finditer(text)]
    # 用字符偏移近似换算字节：按 UTF-8 重编码量长度
    encoded = text.encode("utf-8")
    for i, (pos, name) in enumerate(marks):
        b_start = len(text[:pos].encode("utf-8"))
        b_end = (
            len(text[: marks[i + 1][0]].encode("utf-8"))
            if i + 1 < len(marks)
            else len(encoded)
        )
        seg = text[pos : (marks[i + 1][0] if i + 1 < len(marks) else len(text))]
        rows.append((name, b_end - b_start, seg.count("\n")))
    body = "\n".join(
        "  %-44s %7dB  %4d行" % (n[:44], b, l) for n, b, l in rows
    ) or "  （无二级标题）"
    print("# 流式读取计划 %s" % path)
    print("总字节 %d / 总行 %d / 二级段 %d" % (total, text.count("\n"), len(rows)))
    print(body)
    print("单片上限 %dKB，预计 %d 片读完" % (args.chunk_kb, -(-total // (args.chunk_kb * 1024))))
    print("游标 %d（%d%%）" % (read_cursor(path), 100 * read_cursor(path) // max(1, total)))
    return 0


def cmd_next(args) -> int:
    path = args.file
    total = file_size(path)
    off = read_cursor(path)
    if off >= total:
        print("[EOF] 已读到末尾 %d/%d，读完了。reset 可重来。" % (off, total))
        return 0
    limit = args.chunk_kb * 1024
    with open(path, "rb") as f:
        f.seek(off)
        raw = f.read(limit)
    raw = trim_utf8_tail(raw)
    if not raw:
        print("[EOF] 空片，游标 %d/%d" % (off, total))
        return 0
    new_off = off + len(raw)
    write_cursor(path, new_off)
    body = raw.decode("utf-8", errors="replace")
    print("[CURSOR %d -> %d / %d 片 %dB]" % (off, new_off, total, len(raw)))
    print("-" * 60)
    print(body, end="" if body.endswith("\n") else "\n")
    print("-" * 60)
    if new_off >= total:
        print("[EOF] 本片即末片")
    return 0


def cmd_peek(args) -> int:
    path = args.file
    total = file_size(path)
    off = max(0, min(args.offset, total))
    with open(path, "rb") as f:
        f.seek(off)
        raw = trim_utf8_tail(f.read(args.chunk_kb * 1024))
    print("[PEEK %d -> %d / %d 片 %dB]" % (off, off + len(raw), total, len(raw)))
    print("-" * 60)
    print(raw.decode("utf-8", errors="replace"))
    print("-" * 60)
    return 0


def cmd_reset(args) -> int:
    write_cursor(args.file, 0)
    print("[OK] 游标已归零 %s" % cursor_path(args.file))
    return 0


def cmd_terms(args) -> int:
    """抽术语：优先『转写』段，其次全文。输出出现>=2次的英文标识符。"""
    with open(args.file, "r", encoding="utf-8", errors="replace") as f:
        text = f.read()
    m = re.search(r"^##\s+.*(转写|asr).*$", text, re.M | re.I)
    scope = text[m.start():] if m else text
    cnt = {}
    for tok in TOKEN_RE.findall(scope):
        if tok.lower() in STOP:
            continue
        if len(tok) <= 2:
            continue
        cnt[tok] = cnt.get(tok, 0) + 1
    items = sorted(cnt.items(), key=lambda kv: (-kv[1], kv[0].lower()))
    items = [(k, v) for k, v in items if v >= 2][: args.top]
    print("# 术语表 %s（出现>=2 次，Top %d）" % (os.path.basename(args.file), len(items)))
    print("| 术语 | 次数 |")
    print("| --- | --- |")
    for k, v in items:
        print("| `%s` | %d |" % (k, v))
    return 0


def cmd_grep(args) -> int:
    pat = re.compile(args.pat, re.I)
    hits = 0
    with open(args.file, "r", encoding="utf-8", errors="replace") as f:
        for no, line in enumerate(f, 1):
            if pat.search(line):
                hits += 1
                if hits > args.limit:
                    print("... 命中过多，仅显示前 %d 条" % args.limit)
                    break
                print("%5d | %s" % (no, line.rstrip()))
    if hits == 0:
        print("[MISS] 无命中：%s" % args.pat)
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(add_help=True)
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p):
        p.add_argument("file")
        p.add_argument("--chunk-kb", type=int, default=6,
                       help="单片上限（KB），默认 6")

    p_plan = sub.add_parser("plan")
    common(p_plan)
    p_plan.set_defaults(func=cmd_plan)

    p_next = sub.add_parser("next")
    common(p_next)
    p_next.set_defaults(func=cmd_next)

    p_peek = sub.add_parser("peek")
    common(p_peek)
    p_peek.add_argument("--offset", type=int, default=0)
    p_peek.set_defaults(func=cmd_peek)

    p_reset = sub.add_parser("reset")
    p_reset.add_argument("file")
    p_reset.set_defaults(func=cmd_reset)

    p_terms = sub.add_parser("terms")
    p_terms.add_argument("file")
    p_terms.add_argument("--top", type=int, default=40)
    p_terms.set_defaults(func=cmd_terms)

    p_grep = sub.add_parser("grep")
    p_grep.add_argument("file")
    p_grep.add_argument("--pat", required=True)
    p_grep.add_argument("--limit", type=int, default=40)
    p_grep.set_defaults(func=cmd_grep)

    args = ap.parse_args()
    if not os.path.exists(args.file):
        print("[FATAL] 文件不存在: %s" % args.file, file=sys.stderr)
        return 2
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())

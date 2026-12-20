#!/usr/bin/env python3
"""跨卡引用体检：卡片正文里引用的其它卡编号（Qxxxx / Axxx）是否指对了卡。

用法:
  xref.py scan [目录前缀，如 07]   # 扫描并写 STATE/xref_suspect.tsv，打印统计
  xref.py find <标题正则>          # 按标题找卡（修引用时定位正确目标）

判定: 引用点上下文里的中文短语（≥2 字）出现在目标卡标题 → ok；
      否则 ≥3 字的短语出现在目标卡正文 → weak；都没有 → suspect；目标不存在 → missing。
ok/weak/suspect 都是启发式，suspect 必须人工看。
"""
import collections
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import STATE, all_cards, qid_of, rel  # noqa: E402

REF = re.compile(r"(?<![A-Za-z0-9_])(Q\d{1,4}|A\d{3})(?!\d)")
CJK = re.compile(r"[\u4e00-\u9fff]{2,}")


def title_of(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.startswith("### "):
                return line[4:].split("·", 1)[-1].strip()
    return ""


def body_of(path):
    with open(path, encoding="utf-8") as f:
        text = f.read()
    return "\n".join(l for l in text.split("\n") if not l.startswith("### "))


def scan(prefix=""):
    cards = all_cards()
    info = {}
    for p in cards:
        q = qid_of(p)
        if q:
            info[q] = (p, title_of(p), None)
    rows = []
    stat = collections.Counter()
    for q, (p, title, _) in sorted(info.items()):
        rp_ = rel(p)
        if prefix and not rp_.startswith(prefix):
            continue
        body = body_of(p)
        d = rp_[:2]
        for m in REF.finditer(body):
            ref = m.group(1)
            if ref == q:
                continue
            stat[(d, "total")] += 1
            if ref not in info:
                verdict = "missing"
                ctx = body[max(0, m.start() - 20):m.end() + 24].replace("\n", " ").replace("|", "／")
            else:
                ctx = body[max(0, m.start() - 20):m.end() + 24]
                phrases = CJK.findall(ctx)
                rp, rtitle, rbody = info[ref]
                if rbody is None:
                    rbody = body_of(rp)[:6000]
                    info[ref] = (rp, rtitle, rbody)
                if any(x in rtitle for x in phrases if len(x) >= 2):
                    verdict = "ok"
                elif any(x in rbody for x in phrases if len(x) >= 3):
                    verdict = "weak"
                else:
                    verdict = "suspect"
                ctx = ctx.replace("\n", " ").replace("|", "／")
            stat[(d, verdict)] += 1
            if verdict in ("suspect", "missing"):
                rows.append((d, q, ref, verdict,
                             info[ref][1] if ref in info else "", ctx))
    out = os.path.join(STATE, "xref_suspect.tsv")
    with open(out, "w", encoding="utf-8") as f:
        for r in rows:
            f.write("\t".join(r) + "\n")
    dirs = sorted({d for d, _ in stat})
    for d in dirs:
        print(d, {v: stat[(d, v)] for v in ("total", "ok", "weak", "suspect", "missing")})
    print("写入", out, len(rows), "行")


def cls_of(ref, info):
    if ref not in info:
        return "missing"
    if ref[0] == "A":
        return "A"
    n = int(ref[1:])
    return "Q<300" if n < 300 else "Q300-999" if n < 1000 else "Q1000-5999" if n < 6000 else "Q6000+"


def bigrams(text):
    t = [c for c in text if "\u4e00" <= c <= "\u9fff"]
    return {t[i] + t[i + 1] for i in range(len(t) - 1)}


def verdict_of(phrases, rtitle, rbody):
    if any(x in rtitle for x in phrases if len(x) >= 2):
        return "ok"
    if any(x in rbody for x in phrases if len(x) >= 3):
        return "weak"
    return "suspect"


def propose(prefix, classes, skip=()):
    """对指定目录里的引用逐条给出候选正确目标（标题二元组重合度），供人工裁决。

    输出列: 卡片 occ 引用 现目标标题 窄上下文 宽上下文 候选。A 系只出非 ok 的行。
    """
    cards = all_cards()
    info = {qid_of(p): (p, title_of(p), body_of(p)[:6000]) for p in cards if qid_of(p)}
    tb = {q: (bigrams(t), set(re.findall(r"[A-Za-z_]{3,}", t.lower())))
          for q, (p, t, _) in info.items()}
    for q, (p, t, _) in sorted(info.items()):
        if not rel(p).startswith(prefix) or q in skip:
            continue
        body = body_of(p)
        for occ, m in enumerate(REF.finditer(body)):
            ref = m.group(1)
            if ref == q or cls_of(ref, info) not in classes:
                continue
            ctx = body[max(0, m.start() - 24):m.end() + 28].replace("\n", " ")
            if cls_of(ref, info) == "A" and verdict_of(
                    CJK.findall(ctx), info[ref][1], info[ref][2]) == "ok":
                continue
            wide = body[max(0, m.start() - 70):m.end() + 80].replace("\n", " ")
            cb = bigrams(ctx)
            cands = []
            for tq, (bset, words) in tb.items():
                if tq == q or tq == ref:
                    continue
                hit = len(cb & bset)
                if hit >= 2:
                    cands.append((hit / len(cb) ** 0.5, tq))
            cands.sort(reverse=True)
            best = " ".join(f"{tq}({sc:.1f})" for sc, tq in cands[:3])
            title = info[ref][1][:30] if ref in info else "缺失"
            print(f"{q}\t{occ}\t{ref}\t{title}\t{ctx}\t{wide}\t{best}")


def find(pattern):
    rx = re.compile(pattern)
    for p in all_cards():
        q = qid_of(p)
        if not q:
            continue
        t = title_of(p)
        if rx.search(t):
            print(q, "|", t)


USAGE = """用法:
  xref.py scan                 全库扫描，写 STATE/xref_suspect.tsv 并打印统计
  xref.py scan 07              只扫某个目录
  xref.py find <标题正则>       按标题找卡
  xref.py propose <目录> <类别...> [--skip 卡号,卡号]   给出候选目标（类别: A Q<300 Q300-999 Q1000-5999 Q6000+）
"""

if __name__ == "__main__":
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help", "help"):
        print(USAGE)
    elif args[0] == "find":
        find(" ".join(args[1:]))
    elif args[0] == "propose":
        skip = ()
        rest = args[1:]
        if "--skip" in rest:
            i = rest.index("--skip")
            skip = tuple(rest[i + 1].split(","))
            rest = rest[:i]
        propose(rest[0], set(rest[1:]), skip)
    elif args[0] == "scan" and (len(args) == 1 or re.fullmatch(r"0[1-7]", args[1])):
        scan(args[1] if len(args) > 1 else "")
    else:
        sys.exit("参数不认识，什么都没做（防止误覆盖扫描结果）\n" + USAGE)

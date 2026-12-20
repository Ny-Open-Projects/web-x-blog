#!/usr/bin/env python3
"""把子代理的引用裁决（xref_dec_<n>.tsv）落到卡片上。

用法: xref_apply.py <切片号> [--dry]

REPOINT 按 occ（正文里第几个引用匹配，不计标题行）定位后换编号；STRIP 按 old 串恰好一次做替换。
同一张卡先打人工覆盖（OVERRIDE），再按 occ 从后往前打 REPOINT，最后打 STRIP。
每次落盘前校验：REPOINT 位置上的旧编号必须等于裁决行里的旧编号；STRIP 的 old 必须恰好出现一次。
应用记录追加到 STATE/xref_applied.tsv。
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import STATE, card_path, rel  # noqa: E402
from xref import REF  # noqa: E402

# (切片号, 卡片, occ): ("REPOINT", 新编号) / ("STRIP", old, new) / ("SKIP",)
OVERRIDE = {
    ("3", "A134", "3"): ("REPOINT", "A249"),   # 原判 KEEP；A108 没有 alias/切读内容
    ("3", "A176", "4"): ("REPOINT", "A177"),   # 临时调整 + 重算公平分在 A177
    ("3", "A176", "3"): ("STRIP", "Q142 四项清单逐项勾选", "A142 交接清单逐项勾选"),  # A142 清单是三节
    ("3", "A301", "3"): ("STRIP", "A289 的 patience 对拍里出现过同款工具", "A258 有它的完整实现"),
    ("3", "A127", "4"): ("STRIP", "（Q6544/A108）", "（Q1698）"),   # 同一括号里 Q6544 也指错
    # 切片 2：A229 同一括号里三个旧编号（其中一个指本卡自己），整串替换
    ("2", "A229", "12"): ("SKIP",), ("2", "A229", "13"): ("SKIP",),
    ("2", "A229", "14"): ("STRIP", "（Q221/Q190/Q229）", "（A221/A175/本卡）"),
}


def body_matches(text):
    """与 xref.propose 同一口径：跳过 ### 标题行后的引用匹配列表。"""
    out, pos = [], 0
    for line in text.split("\n"):
        if not line.startswith("### "):
            for m in REF.finditer(line):
                out.append((pos + m.start(), pos + m.end(), m.group(1)))
        pos += len(line) + 1
    return out


def main():
    n = sys.argv[1]
    dry = "--dry" in sys.argv
    sl = [l.rstrip("\n").split("\t") for l in open(os.path.join(STATE, f"xref_slice_{n}.tsv"), encoding="utf-8")]
    dc = [l.rstrip("\n").split("\t") for l in open(os.path.join(STATE, f"xref_dec_{n}.tsv"), encoding="utf-8")]
    assert len(sl) == len(dc), (len(sl), len(dc))
    by_card = {}
    for s, d in zip(sl, dc):
        assert s[0] == d[0] and s[1] == d[1], (s[:3], d[:3])
        if d[2] == "STRIP":
            base = ("STRIP", d[4], d[5])
        else:
            base = (d[2], d[3])
        v = OVERRIDE.get((n, s[0], s[1]), base)
        by_card.setdefault(s[0], []).append((s[1], v, s[2]))
    applied, errors = [], []
    for q, rows in sorted(by_card.items()):
        path = card_path(q)
        text = open(path, encoding="utf-8").read()
        orig = text
        ms = body_matches(text)
        skips = {occ for occ, v, _ in rows if v[0] == "SKIP"}
        # 先按 occ 从后往前打 REPOINT（只动本处编号，前面的位置不受影响），最后打文本锚定的 STRIP
        for occ, v, old_ref in sorted(rows, key=lambda r: -int(r[0])):
            if v[0] != "REPOINT":
                continue
            new = v[1]
            try:
                card_path(new)
            except AssertionError:
                errors.append((q, occ, "新编号不存在或不唯一", new))
                continue
            if new == q:
                errors.append((q, occ, "指向自己", new))
                continue
            if int(occ) >= len(ms) or ms[int(occ)][2] != old_ref:
                errors.append((q, occ, "occ 位置上的编号对不上", ms[int(occ)][2] if int(occ) < len(ms) else "-"))
                continue
            s_, e_, _ = ms[int(occ)]
            if text[s_:e_] != old_ref or orig[s_:e_] != old_ref:
                errors.append((q, occ, "文本已位移，需人工处理", text[s_:e_]))
                continue
            text = text[:s_] + new + text[e_:]
            applied.append((q, occ, old_ref, "REPOINT", new))
        for occ, v, old_ref in rows:
            if v[0] != "STRIP":
                continue
            old, new = v[1], v[2]
            if text.count(old) != 1:
                errors.append((q, occ, "STRIP old 出现 %d 次" % text.count(old), old[:40]))
                continue
            text = text.replace(old, new)
            applied.append((q, occ, old_ref, "STRIP", new[:40]))
        if text != orig and not dry:
            open(path, "w", encoding="utf-8").write(text)
        elif text != orig:
            print("DRY", q, "将改动")
    print("已应用", len(applied), "处；失败", len(errors), "处")
    for e in errors:
        print("  失败:", e)
    if not dry and applied:
        with open(os.path.join(STATE, "xref_applied.tsv"), "a", encoding="utf-8") as f:
            for r in applied:
                f.write("\t".join(("slice" + n,) + r) + "\n")


if __name__ == "__main__":
    main()

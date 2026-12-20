#!/usr/bin/env python3
"""复核子代理的引用裁决：把切片与裁决按行对齐，打印 上下文 | 现目标 | 裁决 | 新目标。

用法: xref_review.py <切片号> [keep|fix]   keep=只看 KEEP 行，fix=只看 REPOINT/STRIP 行（默认）
"""
import collections
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import STATE  # noqa: E402
from xref import title_of  # noqa: E402

n = sys.argv[1]
mode = sys.argv[2] if len(sys.argv) > 2 else "fix"
sl = [l.rstrip("\n").split("\t") for l in open(os.path.join(STATE, f"xref_slice_{n}.tsv"), encoding="utf-8")]
import os as _os
_dec = os.path.join(STATE, f"xref_dec_{n}.tsv")
dc = ([l.rstrip("\n").split("\t") for l in open(_dec, encoding="utf-8")]
      if _os.path.exists(_dec) else [["", "", "KEEP"] for _ in sl])
print("rows", len(sl), len(dc), collections.Counter(r[2] for r in dc if len(r) > 2))
for s, d in zip(sl, dc):
    if mode != "raw":
        assert s[0] == d[0] and s[1] == d[1], (s[:3], d[:3])
    v = d[2] if len(d) > 2 else "?"
    if mode == "raw":
        pass
    elif (mode == "keep") != (v == "KEEP"):
        continue
    mid = s[4].find(s[2])
    ctx = s[4][max(0, mid - 26):mid + len(s[2]) + 26]
    tgt = ""
    if mode == "raw":
        hint = ""
        if s[2][0] == "Q" and len(s[2]) <= 4:
            try:
                from common import card_path
                hint = " ‖同号A: " + title_of(card_path("A" + s[2][1:]))[:24]
            except Exception:  # noqa: BLE001
                hint = ""
        print(f"{s[0]}|{s[1]}|{ctx}|{s[2]}={s[3][:16]}|{s[6][:40] if len(s) > 6 else ''}{hint}")
        continue
    if v == "REPOINT":
        from common import card_path
        try:
            tgt = "→ " + d[3] + " " + title_of(card_path(d[3]))[:26]
        except Exception as e:  # noqa: BLE001
            tgt = "→ " + d[3] + " <<目标异常>>"
    elif v == "STRIP":
        tgt = "old=" + d[4][:30] + " ‖ new=" + d[5][:24]
    note = d[6][:30] if len(d) > 6 else ""
    print(f"{s[0]}|{s[1]}|{ctx}|{s[2]}={s[3][:14]}|{v}{tgt}|{note}")

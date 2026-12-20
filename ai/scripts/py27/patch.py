"""精确替换补丁工具（主 agent 用；核查方只出报告，不写题库）。

- apply([(glob, old, new), ...])   old 必须恰好出现 1 次；单条失败只打 SKIP，不中断
- apply_all(glob, old, new, min_count)  替换全部出现，少于 min_count 则断言失败
- replace_block(glob, new_code, occurrence=0)  整块替换 python 代码块（围栏保留）
- replace_mermaid(qid, new)  替换卡内唯一的 mermaid 图
- replace_span(qid, start, end, new)  替换 [start, end) 之间的内容（含 start、不含 end）
- drop_doubt(qid)  删除 `> [存疑]` 批注行

glob 相对题库根，如 "03-*/Q123-*.md"；拿不准目录用 "0[1-7]-*/Q123-*.md"。
整块替换时要保留卡内原有的 `if __name__ == "__main__"` 守卫。
"""
import glob
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, load  # noqa: E402


def _write(path, text):
    open(path, "w", encoding="utf-8").write(text)


def apply(spec):
    ok = 0
    for rel_glob, old, new in spec:
        path, s = load(rel_glob)
        n = s.count(old)
        if n != 1:
            print(f"SKIP {rel_glob}: old 出现 {n} 次（须恰好 1 次）: {old[:50]!r}")
            continue
        _write(path, s.replace(old, new))
        ok += 1
    print(f"patched {ok}/{len(spec)}")


def apply_all(rel_glob, old, new, min_count=1):
    path, s = load(rel_glob)
    n = s.count(old)
    assert n >= min_count, f"{rel_glob}: old 出现 {n} 次（至少 {min_count}）: {old[:40]}"
    _write(path, s.replace(old, new))
    print(f"replaced {n}: {rel_glob} {old[:30]!r}")


def replace_block(rel_glob, new_code, occurrence=0):
    path, s = load(rel_glob)
    head = "```python\n"
    starts = []
    i = s.find(head)
    while i != -1:
        starts.append(i)
        i = s.find(head, i + 1)
    assert len(starts) > occurrence, (rel_glob, len(starts))
    a = starts[occurrence] + len(head)
    b = s.index("\n```", a)
    old_len = b - a
    _write(path, s[:a] + new_code.rstrip("\n") + s[b:])
    print(f"block ok: {rel_glob} #{occurrence} ({old_len} -> {len(new_code)} chars)")


def replace_mermaid(qid, new):
    path = glob.glob(f"{ROOT}/0[1-7]-*/{qid}-*.md")
    assert len(path) == 1, path
    path = path[0]
    s = open(path, encoding="utf-8").read()
    assert s.count("```mermaid") == 1, path
    a = s.index("```mermaid\n") + len("```mermaid\n")
    b = s.index("\n```", a)
    _write(path, s[:a] + new.strip("\n") + s[b:])
    print(qid, "换图")


def replace_span(qid, start, end, new):
    path = glob.glob(f"{ROOT}/0[1-7]-*/{qid}-*.md")[0]
    s = open(path, encoding="utf-8").read()
    assert s.count(start) == 1 and s.count(end) == 1, (qid, s.count(start), s.count(end))
    a, b = s.index(start), s.index(end)
    assert a < b, qid
    _write(path, s[:a] + new + s[b:])
    print(qid, "span ok")


def drop_doubt(qid):
    path = glob.glob(f"{ROOT}/0[1-7]-*/{qid}-*.md")[0]
    lines = open(path, encoding="utf-8").read().split("\n")
    res, removed = [], 0
    for line in lines:
        if "[存疑]" in line and line.lstrip().startswith(">"):
            removed += 1
            continue
        if line == "" and res and res[-1] == "":
            continue
        res.append(line)
    while res and res[-1] == "":
        res.pop()
    _write(path, "\n".join(res) + "\n")
    print(qid, "清批注", removed)

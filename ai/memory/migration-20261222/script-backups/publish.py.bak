#!/usr/bin/env python3
"""target/27-python-interview → blog/source/_posts/py-interview-3000 进站拷贝。

target 是真源，博客侧不许二次改写，所以这里只拷不改。可以重复执行：
逐文件覆盖拷贝，target 里已经不存在的旧稿会被删掉，最后逐字节比对。

    python3 ai/scripts/py27/publish.py            # 拷贝并校验
    python3 ai/scripts/py27/publish.py --check    # 只校验不写盘
"""
import filecmp
import shutil
import sys
from pathlib import Path

ROOT = Path("/Users/Wang/Code/github/web-x-blog")
SRC = ROOT / "work/target/27-python-interview"
DST = ROOT / "work/blog/source/_posts/py-interview-3000"


def source_files():
    out = []
    for d in sorted(SRC.iterdir()):
        if d.is_dir() and d.name[:2] in ("01", "02", "03", "04", "05", "06", "07") and d.name[2] == "-":
            out += sorted(d.glob("*.md"))
    return out


def main():
    check_only = "--check" in sys.argv
    src = source_files()
    names = [f.name for f in src]
    assert len(set(names)) == len(names), "卡片文件名有重复"
    if not check_only:
        DST.mkdir(parents=True, exist_ok=True)
        stale = [p for p in DST.glob("*.md") if p.name not in set(names)]
        for p in stale:
            p.unlink()
        for f in src:
            shutil.copy2(f, DST / f.name)
        if stale:
            print(f"清掉 target 里已不存在的旧稿 {len(stale)} 篇")
    have = sorted(DST.glob("*.md"))
    missing = set(names) - {p.name for p in have}
    extra = {p.name for p in have} - set(names)
    differ = [f.name for f in src if (DST / f.name).exists() and not filecmp.cmp(f, DST / f.name, shallow=False)]
    print(f"target {len(src)} 篇 / _posts {len(have)} 篇 / 缺 {len(missing)} / 多 {len(extra)} / 内容不同 {len(differ)}")
    for label, items in (("缺", missing), ("多", extra), ("不同", differ)):
        for x in list(items)[:10]:
            print(f"  {label}: {x}")
    return 1 if (missing or extra or differ) else 0


if __name__ == "__main__":
    sys.exit(main())

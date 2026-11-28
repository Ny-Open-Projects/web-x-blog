#!/usr/bin/env python3
"""Phase 5 进站：target 为真源 → blog/source/_posts/<cid>/，同名拷贝 + 三段对账。"""
import filecmp
import os
import shutil

WORK = "/Users/Wang/Code/github/web-x-blog/work"
COURSES = ["mksz737", "mksz920", "mksz948", "mksz952", "mksz1009"]

for cid in COURSES:
    tdir = os.path.join(WORK, "target", cid)
    bdir = os.path.join(WORK, "blog", "source", "_posts", cid)
    os.makedirs(bdir, exist_ok=True)
    files = sorted(f for f in os.listdir(tdir) if f.endswith(".md"))
    for f in files:
        shutil.copy2(os.path.join(tdir, f), os.path.join(bdir, f))
    # 对账：同名 + 逐字节一致
    bfiles = sorted(f for f in os.listdir(bdir) if f.endswith(".md"))
    mismatch = [f for f in files if f not in bfiles or
                not filecmp.cmp(os.path.join(tdir, f), os.path.join(bdir, f), shallow=False)]
    extra = sorted(set(bfiles) - set(files))
    print(f"{cid}: target {len(files)} -> blog {len(bfiles)} | 不一致 {len(mismatch)} | 多余 {len(extra)}")
    if mismatch or extra:
        raise SystemExit(f"{cid} 对账失败: {mismatch[:3]} {extra[:3]}")
print("进站完成，三段对账全绿")

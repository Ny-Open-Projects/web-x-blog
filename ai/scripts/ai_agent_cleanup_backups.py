#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""收尾清理：把 target_v2 里的备份文件挪出成品目录。

背景
----
`finalize` 每次注入前都会留一份 `<成稿>.md.bak-preinject-<时间戳>`（注入前唯一回滚路径），
`write_back` 每次写回断点表都会留一份 `_PROGRESS.md.bak-wb-<时间戳>`。
跑到几百篇时，成品目录里会堆出几百个备份文件，交付时目录不干净。

本脚本只做「挪走」，不删除：
- 把 `target_v2` 下所有 `*.bak-*` 文件按原相对路径搬到 `<课程根>/_backup_target_v2/`；
- 断点表备份单独收到 `<课程根>/_backup_progress/`；
- **残留草稿**（`*.md.draft` / `*.md.draft2` / `*.md.draft.partial-*` 等写手半成品）
  也一起挪到 `_backup_target_v2/`，避免交付目录里混着未注入的稿子；
- 打印搬走清单与体积。

安全阀
------
默认 dry-run，加 `--apply` 才真正移动。
用法：
    python3 ai_agent_cleanup_backups.py            # 只看会挪哪些
    python3 ai_agent_cleanup_backups.py --apply    # 真挪
"""
import argparse
import datetime
import os
import shutil

ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
TARGET_V2 = os.path.join(ROOT, "target_v2")
BAK_TARGET_V2 = os.path.join(ROOT, "_backup_target_v2")
BAK_PROGRESS = os.path.join(ROOT, "_backup_progress")


def collect():
    """返回 [(源路径, 备份根, 目标路径)]。"""
    items = []
    for dirpath, _dirs, files in os.walk(TARGET_V2):
        for name in files:
            is_bak = ".bak-" in name
            # 写手半成品：.md.draft / .md.draft2 / .md.draft.partial-<时间戳> …
            is_draft = ".md.draft" in name
            if not (is_bak or is_draft):
                continue
            src = os.path.join(dirpath, name)
            rel = os.path.relpath(src, TARGET_V2)
            if os.path.basename(rel).startswith("_PROGRESS.md"):
                items.append((src, BAK_PROGRESS, os.path.join(BAK_PROGRESS, rel)))
            else:
                items.append((src, BAK_TARGET_V2, os.path.join(BAK_TARGET_V2, rel)))
    return items


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="真移动；缺省只 dry-run")
    args = ap.parse_args()

    if not os.path.isdir(TARGET_V2):
        raise SystemExit("[FAIL] 找不到 target_v2：%s" % TARGET_V2)

    items = collect()
    if not items:
        print("[OK] 没有备份文件需要清理")
        return 0

    total = 0
    by_root = {}
    for src, bak_root, dst in items:
        total += os.path.getsize(src)
        by_root[bak_root] = by_root.get(bak_root, 0) + 1

    print("待清理备份 %d 个，合计 %.1f MB" % (len(items), total / 1048576.0))
    for root, n in by_root.items():
        print("  -> %s : %d 个" % (root, n))

    if not args.apply:
        print("\n[dry-run] 未移动。加 --apply 执行。")
        return 0

    stamp = datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    moved = 0
    for src, bak_root, dst in items:
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if os.path.exists(dst):
            stem, ext = os.path.splitext(dst)
            dst = "%s.%s%s" % (stem, stamp, ext)
        shutil.move(src, dst)
        moved += 1
    print("[OK] 已挪走 %d 个备份文件（原件保留，未删除）" % moved)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

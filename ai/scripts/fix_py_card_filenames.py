#!/usr/bin/env python3
"""py-interview 卡片文件名规范化：编号补三位前缀，下划线改短横线。

规则（与 _pipeline/validate.py 的 FILENAME_RE 一致）：<三位编号>-<英文短横线>.md
安全措施：
  1. 先 dry-run 打印全部映射与冲突，确认后才执行
  2. 在 git 里的用 git mv 保留历史，未跟踪的用 os.rename
  3. 目标已存在则跳过并报错，绝不覆盖
用法：
  python3 ai/scripts/fix_py_card_filenames.py           # dry-run
  python3 ai/scripts/fix_py_card_filenames.py --apply   # 执行
"""
import os
import re
import subprocess
import sys

ROOT = "/Users/Wang/Code/github/web-x-blog"
TARGET = os.path.join(ROOT, "work/13.py-interview/target/target")
REL = "work/13.py-interview/target/target"


def tracked():
    try:
        out = subprocess.run(["git", "ls-files", REL], cwd=ROOT,
                             capture_output=True, text=True, check=True).stdout
        return set(os.path.basename(p) for p in out.strip().split("\n") if p)
    except Exception:
        return set()


def plan():
    files = sorted(f for f in os.listdir(TARGET) if f.endswith(".md"))
    moves, conflicts, unparsed = [], [], []
    seen = set()
    for f in files:
        m = re.match(r"^(\d+)[_-](.+)\.md$", f)
        if not m:
            unparsed.append(f)
            continue
        num = str(int(m.group(1))).zfill(3)
        slug = m.group(2).replace("_", "-")
        nn = f"{num}-{slug}.md"
        if nn == f:
            continue
        if nn in seen or os.path.exists(os.path.join(TARGET, nn)):
            conflicts.append((f, nn))
            continue
        seen.add(nn)
        moves.append((f, nn))
    return moves, conflicts, unparsed


def main():
    apply = "--apply" in sys.argv
    moves, conflicts, unparsed = plan()
    print(f"待重命名 {len(moves)} 张 | 冲突 {len(conflicts)} | 解析失败 {len(unparsed)}")
    if unparsed:
        print("解析失败（跳过）:", ", ".join(unparsed[:5]))
    if conflicts:
        print("冲突（跳过）:")
        for a, b in conflicts[:10]:
            print(f"  {a} -> {b}")

    if not apply:
        for a, b in moves[:10]:
            print(f"  {a}  ->  {b}")
        print(f"... 共 {len(moves)} 条（dry-run，未执行）")
        return

    tracked_set = tracked()
    done, failed = 0, []
    for a, b in moves:
        try:
            if a in tracked_set:
                subprocess.run(["git", "mv", f"{REL}/{a}", f"{REL}/{b}"],
                               cwd=ROOT, check=True, capture_output=True)
            else:
                os.rename(os.path.join(TARGET, a), os.path.join(TARGET, b))
            done += 1
        except Exception as e:
            failed.append((a, b, str(e)[:80]))
    print(f"已重命名 {done} 张 | 失败 {len(failed)}")
    for a, b, e in failed[:10]:
        print(f"  失败 {a} -> {b}: {e}")


main()

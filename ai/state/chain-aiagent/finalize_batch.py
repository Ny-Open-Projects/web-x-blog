#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""批次收口：串行写回 + 字节校验 + 门禁留档。

只做确定性动作，不生成内容：

    status            打印各批剩余/完成情况（从断点表实盘读）
    finalize <no>     对第 no 批逐篇跑 batch_run finalize（不注入，写手已注入），
                      校验字节下限，写 logs/gate-batch-NN.txt
    next              打印下一个可执行批次号（任务书指出来的那个）

用法：
  python3 finalize_batch.py status
  python3 finalize_batch.py finalize 1
  python3 finalize_batch.py next
"""
import json
import os
import subprocess
import sys

R = ("/Volumes/XDISK X9/学习/AI/done/other/xxx/"
     "慕课网体系课-AI Agent全栈开发工程师【完结】")
REPO = "/Users/Wang/Code/github/web-x-blog"
BASE = os.path.join(REPO, "ai/state/chain-aiagent")
PROGRESS = os.path.join(R, "target_v2", "_PROGRESS.md")
PLAN = os.path.join(BASE, "BATCH_PLAN.md")
PY = "/usr/local/bin/python3"
BATCH_RUN = os.path.join(REPO, "ai/scripts/ai_agent_batch_run.py")
FLOOR = 32768


def parse_plan():
    """从 BATCH_PLAN.md 的「单元明细」表取 lid -> (rel, batch)。"""
    units = []
    in_detail = False
    for ln in open(PLAN, encoding="utf-8"):
        if ln.startswith("## 单元明细"):
            in_detail = True
            continue
        if in_detail and ln.startswith("| `"):
            c = [x.strip() for x in ln.strip().strip("|").split("|")]
            if len(c) < 6:
                continue
            units.append({
                "lid": c[0].strip("`"),
                "kind": c[1],
                "rel": c[4].strip("`"),
                "batch": int(c[5]),
            })
    return units


def prog_status():
    out = {}
    for ln in open(PROGRESS, encoding="utf-8"):
        if not ln.startswith("|"):
            continue
        c = [x.strip() for x in ln.strip().strip("|").split("|")]
        if len(c) < 5 or c[0] == "状态":
            continue
        out[c[1]] = c[0]
    return out


def cmd_status():
    units = parse_plan()
    st = prog_status()
    by_batch = {}
    for u in units:
        by_batch.setdefault(u["batch"], []).append(u)
    total_done = 0
    for no in sorted(by_batch):
        us = by_batch[no]
        d = sum(1 for u in us if st.get(u["lid"]) == "done")
        total_done += d
        mark = "OK" if d == len(us) else ("RUN" if d else "--")
        print("batch %02d  %d/%d  %s" % (no, d, len(us), mark))
    print("total done %d / %d" % (total_done, len(units)))
    return 0


def cmd_next():
    units = parse_plan()
    st = prog_status()
    by_batch = {}
    for u in units:
        by_batch.setdefault(u["batch"], []).append(u)
    for no in sorted(by_batch):
        if any(st.get(u["lid"]) != "done" for u in by_batch[no]):
            print(no)
            return 0
    print(0)
    return 0


def cmd_finalize(no):
    units = [u for u in parse_plan() if u["batch"] == no]
    if not units:
        raise SystemExit("第 %d 批没有单元" % no)
    st = prog_status()
    log = os.path.join(BASE, "logs", "gate-batch-%02d.txt" % no)
    os.makedirs(os.path.dirname(log), exist_ok=True)
    lines = []
    total = 0
    fails = 0
    for u in units:
        lid, rel = u["lid"], u["rel"]
        blog = os.path.join(R, "target_v2", rel)
        if not os.path.exists(blog):
            lines.append("%s | MISSING | %s" % (lid, rel))
            fails += 1
            continue
        size = os.path.getsize(blog)
        if size < FLOOR:
            lines.append("%s | SIZE_FAIL %d B (< %d) | %s" % (lid, size, FLOOR, rel))
            fails += 1
            continue
        if st.get(lid) == "done":
            lines.append("%s | ALREADY_DONE %d B | %s" % (lid, size, rel))
            total += size
            continue
        p = subprocess.run(
            [PY, BATCH_RUN, "finalize", lid, "--rel", rel, "--no-inject"],
            cwd=REPO, capture_output=True, text=True)
        ok = p.returncode == 0
        tail = (p.stdout or "").strip().split("\n")[-1][:160]
        if ok:
            total += size
            lines.append("%s | PASS %d B | %s" % (lid, size, tail))
        else:
            fails += 1
            lines.append("%s | FAIL | %s\n  %s" % (lid, tail, (p.stderr or "")[:400]))
        print("%s %s %d B" % ("OK " if ok else "FAIL", lid, size))
    head = "batch %02d  units=%d  fails=%d  bytes=%d  floor=%d" % (
        no, len(units), fails, total, FLOOR)
    with open(log, "w", encoding="utf-8", newline="\n") as f:
        f.write(head + "\n\n" + "\n".join(lines) + "\n")
    print(head)
    print("log -> %s" % log)
    return 0 if fails == 0 else 1


def main():
    a = sys.argv[1:]
    if not a or a[0] == "status":
        return cmd_status()
    if a[0] == "next":
        return cmd_next()
    if a[0] == "finalize":
        return cmd_finalize(int(a[1]))
    raise SystemExit(__doc__)


if __name__ == "__main__":
    sys.exit(main())

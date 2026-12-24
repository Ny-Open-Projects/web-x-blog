#!/usr/bin/env python3
"""渡一最终 blog 批量改稿的批次账本：领取 / 提交 / 释放 / 查看。

设计目标：
- 断点续跑：已领取但未提交的 slug 记为 in_flight，下一轮不会重复领取。
- 节奏控制：提交后 COOLDOWN_SEC 内不再领取新批次；下一轮排期一律以本脚本输出的
  NEXT_AT 为准（冷却结束时刻 / 在跑批次的预计完成时刻），不用外部时间盲算，避免
  「排早了撞冷却、排晚了空等」这类空转。
- 主题去重：账本 topics 里的关键词不会在后续批次标题里重复出现。
- 域轮转：按 React / JS / 工程化 / Vue 等bucket 轮转取篇，避免一批全挤在同一模块。

用法：
  python3 ai/scripts/duyi_batch_next.py status
  python3 ai/scripts/duyi_batch_next.py claim 5 [--dry-run]
  python3 ai/scripts/duyi_batch_next.py commit --topics "主题A|主题B"
  python3 ai/scripts/duyi_batch_next.py release
  python3 ai/scripts/duyi_batch_next.py stop [--resume]
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import sys
import time
from datetime import datetime

ROOT = "/Users/Wang/Code/github/web-x-blog"
GATE = os.path.join(ROOT, "ai/memory/duyi-release-gate.csv")
LEDGER = os.path.join(ROOT, "ai/memory/duyi-batch-ledger.json")
COOLDOWN_SEC = 2 * 60          # 提交后的冷却时长（唯一事实源，打印与排期都用它）
STALE_SEC = 25 * 60            # claim 时僵死批次的自动清理阈值
READY_HINT_SEC = 10 * 60       # 在跑批次的排期窗口（用户 2026-12-18 要求缩短批次间隔）
RETRY_SEC = 2 * 60             # 在跑批次已超窗口后的复查间隔

# 已完成 10 篇：样板 5 篇 + 第 1 批 5 篇。首次运行时据此建账本。
SEED_DONE = [
    "0004-tech-m01-004",
    "0130-tech-m11-001",
    "0105-tech-m08-003",
    "0140-tech-m12-003",
    "0297-tech-m16-020",
    "0918-career-m06-024",
    "0531-tech-m23-010",
    "1783-interview-m08-009",
    "1202-career-m10-032",
    "0922-career-m06-028",
]
SEED_TOPICS = [
    "精灵图", "CommonJS", "URL", "Vue 核心概念", "防抖",
    "React Diff", "事件循环", "作用域插槽", "CSS Module", "Hooks",
]

# 域优先级：高危域在前，其余按清单原顺序。
BUCKETS = [
    ("react", ["02 就业提升/06 新React", "02 就业提升/07 React", "04 项目实战/01 React项目实战"]),
    ("js", ["01 技术提升/23 JavaScript详细版", "01 技术提升/16 JavaScript完美收官", "01 技术提升/21 ES6详细版", "03 笔面试题/03 JavaScript", "03 笔面试题/04 Promise"]),
    ("eng", ["01 技术提升/11 工程化", "02 就业提升/10 Webpack详细版", "03 笔面试题/07 工程化", "02 就业提升/16 TypeScript进阶"]),
    ("vue", ["01 技术提升/12 Vue入门到实战", "01 技术提升/26 vue3", "03 笔面试题/08 vue", "01 技术提升/13 Vue组件库从入门到实战"]),
]


def load():
    if not os.path.exists(LEDGER):
        data = {
            "done": SEED_DONE,
            "topics": SEED_TOPICS,
            "in_flight": None,
            "last_batch_at": None,
            "history": [],
        }
        save(data)
        return data
    with open(LEDGER, encoding="utf-8") as f:
        return json.load(f)


def save(data):
    with open(LEDGER, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def rows():
    with open(GATE, encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def norm(s):
    return "".join(ch for ch in s.lower() if ch.isalnum() or "\u4e00" <= ch <= "\u9fff")


def topic_overlap(title, topics):
    t = norm(title)
    for topic in topics:
        k = norm(topic)
        if len(k) >= 3 and k in t:
            return topic
    return None


def bucket_of(module):
    for name, prefixes in BUCKETS:
        for p in prefixes:
            if module.startswith(p):
                return name
    return "other"


def candidates(data):
    taken = set(data["done"])
    if data.get("in_flight"):
        taken.update(data["in_flight"]["slugs"])
    grouped = {}
    for r in rows():
        if r["slug"] in taken:
            continue
        if topic_overlap(r["title"], data.get("topics", [])):
            continue
        b = bucket_of(r["module"])
        grouped.setdefault(b, []).append(r)
    order = [name for name, _ in BUCKETS] + ["other"]
    # 轮转：每一轮从每个 bucket 各取一篇，保证一批里域分散。
    out = []
    idx = {b: 0 for b in grouped}
    while True:
        added = False
        for b in order:
            if b not in grouped:
                continue
            i = idx[b]
            if i < len(grouped[b]):
                out.append(grouped[b][i])
                idx[b] += 1
                added = True
        if not added:
            break
    return out


def fmt(r):
    slug = r["slug"]
    return (
        f"{slug}\t{r['title']}\t{r['module']}\n"
        f"    源稿：{r['src']}\n"
        f"    成品：{os.path.join(ROOT, 'work/38.duiyi/blog', slug + '.md')}"
    )


def iso(ts):
    return datetime.fromtimestamp(ts).isoformat(timespec="seconds")


def next_run_at(data, now=None):
    """下一轮该在什么时刻唤醒。返回 (iso 时间, 原因)。

    这是排期的唯一事实源：冷却期就返回冷却结束时刻，在跑批次就返回预计完成时刻，
    都已经过去才返回「现在」。外部只读 NEXT_AT，不做任何加分钟的算术。
    """
    now = now or time.time()
    inflight = data.get("in_flight")
    if inflight:
        at = datetime.fromisoformat(inflight["at"]).timestamp()
        est = at + READY_HINT_SEC
        if now < est:
            return iso(est), f"RUNNING 批次预计 {READY_HINT_SEC // 60} 分钟完成，避开它的执行窗口"
        return iso(now + RETRY_SEC), f"RUNNING 批次已超过 {READY_HINT_SEC // 60} 分钟，{RETRY_SEC // 60} 分钟后复查"
    last = data.get("last_batch_at")
    if last:
        end = datetime.fromisoformat(last).timestamp() + COOLDOWN_SEC
        if now < end:
            return iso(end), f"COOLDOWN 提交后冷却 {COOLDOWN_SEC // 60} 分钟结束"
    return iso(now), "READY 可立即领取"


def cmd_status(data, args):
    print(f"已完成 {len(data['done'])} / 795")
    if data.get("stop"):
        print("STOP 状态：已手动停止，不会领取新批次")
    if data.get("in_flight"):
        print("in_flight:", ", ".join(data["in_flight"]["slugs"]))
    else:
        print("in_flight: 无")
    left = len(candidates(data))
    print(f"可领取候选 {left} 篇")
    at, why = next_run_at(data)
    print(f"NEXT_AT {at}（{why}）")
    for r in candidates(data)[:8]:
        print("  ", fmt(r).replace("\n", "\n     "))


def cmd_claim(data, args):
    if data.get("stop"):
        print("STOP 已手动停止，不再领取新批次")
        return 0
    now = time.time()
    last = data.get("last_batch_at")
    if last:
        elapsed = now - datetime.fromisoformat(last).timestamp()
        left = int(COOLDOWN_SEC - elapsed)
        if left > 0:
            at, _ = next_run_at(data, now)
            print(f"COOLDOWN 还需等待 {left} 秒（上次提交于 {last}）")
            print(f"NEXT_AT {at}")
            return 0
    inflight = data.get("in_flight")
    if inflight:
        elapsed = now - datetime.fromisoformat(inflight["at"]).timestamp()
        if elapsed < STALE_SEC:
            at, _ = next_run_at(data, now)
            print("RUNNING 已有批次在执行：" + ", ".join(inflight["slugs"]))
            print(f"NEXT_AT {at}")
            return 0
        print("STALE 清理超时批次：" + ", ".join(inflight["slugs"]))
        data["in_flight"] = None
        save(data)

    pool = candidates(data)
    if not pool:
        print("DONE 没有可领取的候选，全部 795 篇已处理")
        return 0
    picked = pool[: args.n]
    if args.dry_run:
        print("DRY-RUN 不写账本：")
    else:
        data["in_flight"] = {"slugs": [r["slug"] for r in picked], "at": datetime.now().isoformat(timespec="seconds")}
        save(data)
        print(f"CLAIMED {len(picked)} 篇：")
    for r in picked:
        print(fmt(r))
    return 0


def cmd_commit(data, args):
    inflight = data.get("in_flight")
    if not inflight:
        print("NOOP 没有 in_flight 批次")
        return 0
    slugs = inflight["slugs"]
    for s in slugs:
        if s not in data["done"]:
            data["done"].append(s)
    if args.topics:
        for t in args.topics.split("|"):
            t = t.strip()
            if t and t not in data["topics"]:
                data["topics"].append(t)
    data["history"].append({"at": datetime.now().isoformat(timespec="seconds"), "slugs": slugs})
    data["in_flight"] = None
    data["last_batch_at"] = datetime.now().isoformat(timespec="seconds")
    save(data)
    print(f"COMMITTED {len(slugs)} 篇，累计 {len(data['done'])} / 795；冷却 {COOLDOWN_SEC // 60} 分钟")
    print(f"NEXT_AT {next_run_at(data)[0]}")
    return 0


def cmd_stop(data, args):
    data["stop"] = args.value
    save(data)
    print("STOPPED 后续批次已停止" if args.value else "RESUMED 后续批次已恢复")
    return 0


def cmd_release(data, args):
    inflight = data.get("in_flight")
    if not inflight:
        print("NOOP 没有 in_flight 批次")
        return 0
    print("RELEASED：" + ", ".join(inflight["slugs"]))
    data["in_flight"] = None
    save(data)
    return 0


def cmd_next(data, args):
    at, why = next_run_at(data)
    print(f"NEXT_AT {at}")
    print(f"原因：{why}")
    return 0


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status")
    sub.add_parser("next")
    p = sub.add_parser("claim")
    p.add_argument("n", type=int)
    p.add_argument("--dry-run", action="store_true")
    p = sub.add_parser("commit")
    p.add_argument("--topics", default="")
    sub.add_parser("release")
    p = sub.add_parser("stop")
    p.add_argument("--resume", action="store_true")
    args = ap.parse_args()

    if args.cmd == "claim" and not (1 <= args.n <= 8):
        print("n 必须在 1–8 之间", file=sys.stderr)
        sys.exit(2)

    data = load()
    return {
        "status": cmd_status,
        "next": cmd_next,
        "claim": cmd_claim,
        "commit": cmd_commit,
        "release": cmd_release,
        "stop": lambda d, a: cmd_stop(d, type("X", (), {"value": not a.resume})()),
    }[args.cmd](data, args)


if __name__ == "__main__":
    sys.exit(main())

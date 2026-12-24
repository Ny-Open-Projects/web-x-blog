# -*- coding: utf-8 -*-
"""
批次调度 + 进度落盘
用法：
  python batch_runner.py --all              全量跑（自动跳过已完成的批次）
  python batch_runner.py --from 4           从第 4 批开始
  python batch_runner.py --only 4           只跑第 4 批
  python batch_runner.py --force --all      忽略 .done 重跑
  python batch_runner.py --seed             写入假数据，先看页面
  python batch_runner.py --list             只打印批次清单
"""
import argparse
import json
import os
import queue
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor

BASE = os.path.dirname(os.path.abspath(__file__))
CFG_PATH = os.path.join(BASE, "config.json")
REPORTS = os.path.join(BASE, "reports")
PROG = os.path.join(BASE, "progress.json")
EVTS = os.path.join(BASE, "events.jsonl")
SUMMARY = os.path.join(BASE, "SUMMARY.md")

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

_lock = threading.Lock()
_state = {}


def now():
    return time.time()


def iso(ts=None):
    return time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(ts or now()))


def load_cfg():
    with open(CFG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def atomic_write(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        if isinstance(data, str):
            f.write(data)
        else:
            json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


def emit_event(level, msg, batch=None, file=None):
    rec = {"ts": now(), "time": iso(), "level": level, "msg": msg}
    if batch is not None:
        rec["batch"] = batch
    if file:
        rec["file"] = file
    with open(EVTS, "a", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def dump_progress(state=None):
    if state:
        _state.update(state)
    _state["updated_at"] = now()
    with _lock:
        atomic_write(PROG, _state)


def enumerate_files(blog_dir):
    groups = sorted([d for d in os.listdir(blog_dir) if os.path.isdir(os.path.join(blog_dir, d))])
    out = []
    for g in groups:
        gp = os.path.join(blog_dir, g)
        files = sorted([f for f in os.listdir(gp) if f.lower().endswith(".md")])
        for f in files:
            out.append((g, os.path.join(g, f)))
    return out


def make_batches(items, size):
    batches = []
    for i in range(0, len(items), size):
        chunk = items[i:i + size]
        batches.append({"no": len(batches) + 1, "group": chunk[0][0],
                        "files": [c[1].replace("\\", "/") for c in chunk]})
    return batches


def new_state(batches, cfg):
    return {
        "state": "idle",
        "started_at": None,
        "updated_at": now(),
        "total": sum(len(b["files"]) for b in batches),
        "done_count": 0,
        "batch_size": cfg.get("batch_size", 10),
        "batch_total": len(batches),
        "current_batch": 0,
        "elapsed": 0,
        "eta": None,
        "counts": {"p0": 0, "p1": 0, "pass": 0, "skip": 0},
        "batches": [{"no": b["no"], "group": b["group"], "state": "pending", "total": len(b["files"]),
                     "p0": 0, "p1": 0, "pass": 0, "skip": 0, "items": [],
                     "started_at": None, "finished_at": None, "duration": None} for b in batches],
        "p0_list": [],
        "workers": cfg.get("workers", 4),
    }


def write_batch_md(b, cfg):
    lines = ["# 批次 %02d · %s" % (b["no"], b["group"]), "",
             "- 通过 %d · 跳过 %d · 有 P1 %d · 有 P0 %d · 耗时 %ss" % (
                 b["pass"], b["skip"], b["p1"], b["p0"], b["duration"]), ""]
    if b["p0"]:
        lines += ["## 需要动手修（P0）", ""]
        for it in b["items"]:
            for p in it["p0"]:
                lines.append("- `%s` L%s [%s] %s" % (it["file"], p.get("line", 0), p.get("kind"), p.get("msg")))
        lines.append("")
    lines += ["## 明细", "", "| 状态 | 文件 | P0 | P1 | P2 | 代码块(全/可编译/片段/非码) | 耗时 |",
              "|---|---|---|---|---|---|---|"]
    icon = {"pass": "✅", "p1": "⚠️", "p0": "❌", "skip": "⏭️"}
    for it in b["items"]:
        bl = it["blocks"]
        lines.append("| %s | `%s` | %d | %d | %d | %d(%d/%d/%d/%d) | %ss |" % (
            icon.get(it["state"], "?"), it["file"], len(it["p0"]), len(it["p1"]), len(it["p2"]),
            bl["total"], bl["complete"], bl["fragment"], bl["noncode"], bl.get("compiled", 0),
            it["duration"]))
    warns = [(it, p) for it in b["items"] for p in it["p1"]]
    if warns:
        lines += ["", "## P1 提醒（缺依赖 / 片段语法）", ""]
        for it, p in warns[:40]:
            lines.append("- `%s` L%s [%s] %s" % (it["file"], p.get("line", 0), p.get("lang", p.get("kind")),
                                                 (p.get("msg") or "")[:200]))
        if len(warns) > 40:
            lines.append("- …其余 %d 条见 batch_%02d.json" % (len(warns) - 40, b["no"]))
    return "\n".join(lines) + "\n"


def run_batch(b, checker, cfg, total_batches):
    no, files = b["no"], b["files"]
    bs = _state["batches"][no - 1]
    bs["state"] = "running"
    bs["started_at"] = now()
    _state["current_batch"] = no
    _state["state"] = "running"
    dump_progress()
    print("\n[批次 %02d/%02d] %s —— %d 篇" % (no, total_batches, b["group"], len(files)), flush=True)
    emit_event("info", "批次 %02d 开始（%d 篇）" % (no, len(files)), batch=no)

    t0 = now()
    q = queue.Queue()
    for i, f in enumerate(files, 1):
        q.put((i, f))

    def worker():
        while True:
            try:
                i, f = q.get_nowait()
            except queue.Empty:
                return
            try:
                r = checker.check(f)
            except Exception as e:
                r = {"file": f, "group": b["group"], "state": "p0", "duration": 0,
                     "p0": [{"kind": "crash", "line": 0, "msg": "检查器异常：%s" % e}],
                     "p1": [], "p2": [], "blocks": {"total": 0, "complete": 0, "fragment": 0,
                                                    "noncode": 0, "compiled": 0}}
            with _lock:
                bs["items"].append(r)
                name = os.path.basename(r["file"])
                bl = r["blocks"]
                icon = {"pass": "✅", "p1": "⚠️", "p0": "❌", "skip": "⏭️"}.get(r["state"], "?")
                tail = "代码块%d（可编译%d/片段%d/非码%d）" % (
                    bl["total"], bl["complete"], bl["fragment"], bl["noncode"])
                if r["state"] == "skip":
                    tail = "纯文档无代码，跳过"
                print("  [%d/%d] %s %s   P0=%d P1=%d P2=%d  %s" % (
                    len(bs["items"]), len(files), icon, name,
                    len(r["p0"]), len(r["p1"]), len(r["p2"]), tail), flush=True)
                if r["p0"]:
                    for p in r["p0"]:
                        print("        └ P0 L%s [%s] %s" % (p.get("line", 0), p.get("lang", p.get("kind")),
                                                           (p.get("msg") or "")[:180]), flush=True)
                    _state["p0_list"].append({"file": r["file"], "batch": no,
                                              "issues": [p.get("msg") for p in r["p0"][:3]]})
                    emit_event("p0", "%s：%s" % (name, (r["p0"][0].get("msg") or "")[:160]), batch=no, file=r["file"])
                elif r["state"] == "p1":
                    emit_event("warn", "%s：%d 项 P1" % (name, len(r["p1"])), batch=no, file=r["file"])
                _state["done_count"] += 1
                _state["counts"][r["state"]] = _state["counts"].get(r["state"], 0) + 1
                bs[r["state"]] = bs.get(r["state"], 0) + 1
                el = now() - _state["started_at"]
                _state["elapsed"] = round(el, 1)
                if _state["done_count"] > 3:
                    _state["eta"] = round(el / _state["done_count"] * (_state["total"] - _state["done_count"]), 0)
                dump_progress()
                q.task_done()

    ths = [threading.Thread(target=worker, daemon=True) for _ in range(min(cfg.get("workers", 4), max(1, len(files))))]
    for t in ths:
        t.start()
    for t in ths:
        t.join()

    bs["items"].sort(key=lambda x: x["file"])
    bs["duration"] = round(now() - t0, 1)
    bs["finished_at"] = now()
    bs["state"] = "done"
    with open(os.path.join(REPORTS, "batch_%02d.json" % no), "w", encoding="utf-8", newline="\n") as f:
        json.dump({"no": no, "group": b["group"], "duration": bs["duration"], "items": bs["items"]},
                  f, ensure_ascii=False, indent=1)
    atomic_write(os.path.join(REPORTS, "batch_%02d.md" % no), write_batch_md(bs, cfg))
    atomic_write(os.path.join(REPORTS, "batch_%02d.done" % no), iso())
    dump_progress()
    print("✅ 批次 %02d 完成：通过 %d · 跳过 %d · P1 %d · P0 %d · 耗时 %ss → reports/batch_%02d.md" % (
        no, bs["pass"], bs["skip"], bs["p1"], bs["p0"], bs["duration"], no), flush=True)
    emit_event("info", "批次 %02d 完成（通过 %d / P0 %d）" % (no, bs["pass"], bs["p0"]), batch=no)


def write_summary(state, cfg):
    tot = state["total"]
    c = state["counts"]
    bad = tot - c.get("pass", 0) - c.get("skip", 0)
    lines = ["# 校验汇总 · 妙码学院-大前端架构师训练营", "",
             "- 执行时间：%s ~ %s" % (iso(state["started_at"]), iso()),
             "- 总篇数：%d（%d 批，每批 %d 篇，并发 %d）" % (tot, state["batch_total"],
                                                       state["batch_size"], state["workers"]),
             "- 通过：%d · 跳过：%d · 有 P1：%d · 有 P0：%d · 通过率（含跳过）：%.1f%%" % (
                 c.get("pass", 0), c.get("skip", 0), c.get("p1", 0), c.get("p0", 0),
                 (c.get("pass", 0) + c.get("skip", 0)) * 100.0 / max(1, tot)),
             "", "## 需要你动手改的清单（P0）", ""]
    if state["p0_list"]:
        for it in state["p0_list"]:
            lines.append("- `%s`（批次 %02d）" % (it["file"], it["batch"]))
            for m in it.get("issues", []):
                lines.append("  - %s" % str(m)[:300])
    else:
        lines.append("- 无。所有完整程序均通过真编译，代码围栏全部闭合。")
    # 错误类型 TOP
    kinds = {}
    for b in state["batches"]:
        for it in b["items"]:
            for p in it["p0"] + it["p1"] + it["p2"]:
                k = p.get("kind") or "other"
                kinds[k] = kinds.get(k, 0) + 1
    if kinds:
        lines += ["", "## 问题类型分布", ""]
        for k, v in sorted(kinds.items(), key=lambda x: -x[1])[:12]:
            lines.append("- %s：%d" % (k, v))
    lines += ["", "## 分批次结果", "", "| 批次 | 分组 | 篇数 | 通过 | 跳过 | P1 | P0 | 耗时 |",
              "|---|---|---|---|---|---|---|---|"]
    for b in state["batches"]:
        lines.append("| %02d | %s | %d | %d | %d | %d | %d | %ss |" % (
            b["no"], b["group"], b["total"], b["pass"], b["skip"], b["p1"], b["p0"], b["duration"]))
    lines += ["", "## 说明", "",
              "- P0 = 硬错：代码围栏未闭合、完整程序真编译失败、JSON 解析失败、可编译段语法错误。",
              "- P1 = 需看一眼：片段类代码语法/括号问题、Java 缺依赖（cannot find symbol）、TS 非语法类诊断。",
              "- P2 = 风格：机构名残留、跨篇引用、模板句、标题跳级、链接失效、整行加粗、破折号偏多。",
              "- 片段类代码（含 `...` / `// 省略`）不做真编译，避免缺 import 造成大面积假 P0。"]
    atomic_write(SUMMARY, "\n".join(lines) + "\n")


def seed_mode(cfg):
    blog = os.path.join(BASE, cfg.get("blog_dir", "../blog"))
    items = enumerate_files(os.path.abspath(blog))
    batches = make_batches(items, cfg.get("batch_size", 10))
    st = new_state(batches, cfg)
    st["state"] = "running"
    st["started_at"] = now() - 412
    st["current_batch"] = 6
    st["done_count"] = 53
    st["elapsed"] = 412
    st["eta"] = 1490
    import random
    random.seed(7)
    for b, src in zip(st["batches"], batches):
        b["files"] = src["files"]
        if b["no"] < 6:
            b["state"] = "done"
            b["pass"] = random.randint(7, 9)
            b["skip"] = random.randint(0, 2)
            b["p1"] = 10 - b["pass"] - b["skip"] - (1 if random.random() < 0.4 else 0)
            b["p0"] = max(0, 10 - b["pass"] - b["skip"] - b["p1"])
            b["duration"] = round(random.uniform(38, 72), 1)
            for f in b["files"][:10]:
                sd = "pass" if random.random() > 0.25 else ("p1" if random.random() > 0.4 else "p0")
                b["items"].append({"file": f, "group": b["group"], "state": sd, "duration": round(random.uniform(1, 6), 2),
                                   "p0": [{"kind": "code", "line": 142, "lang": "js",
                                           "msg": "SyntaxError: Unexpected token ';'（演示数据）"}] * (1 if sd == "p0" else 0),
                                   "p1": [{"kind": "code", "line": 88, "lang": "java",
                                           "msg": "cannot find symbol（演示数据）"}] * (2 if sd != "pass" else 0),
                                   "p2": [{"kind": "bold", "line": 12, "msg": "整行加粗 5 处（演示数据）"}],
                                   "blocks": {"total": 9, "complete": 3, "fragment": 5, "noncode": 1, "compiled": 3}})
        elif b["no"] == 6:
            b["state"] = "running"
            b["started_at"] = now() - 26
            b["pass"], b["skip"], b["p1"], b["p0"] = 3, 0, 0, 0
            for f in b["files"][:3]:
                b["items"].append({"file": f, "group": b["group"], "state": "pass", "duration": 2.1,
                                   "p0": [], "p1": [], "p2": [],
                                   "blocks": {"total": 7, "complete": 2, "fragment": 4, "noncode": 1, "compiled": 2}})
    st["counts"] = {"p0": sum(1 for b in st["batches"] for it in b["items"] if it["state"] == "p0"),
                    "p1": sum(1 for b in st["batches"] for it in b["items"] if it["state"] == "p1"),
                    "pass": sum(1 for b in st["batches"] for it in b["items"] if it["state"] == "pass"),
                    "skip": 0}
    st["p0_list"] = [{"file": it["file"], "batch": b["no"], "issues": [it["p0"][0]["msg"]]}
                     for b in st["batches"] for it in b["items"] if it["state"] == "p0"]
    _state.clear()
    _state.update(st)
    dump_progress()
    for i in range(1, 6):
        emit_event("info", "（演示）批次 %02d 完成" % i, batch=i)
    emit_event("p0", "（演示）05-xxx.md：SyntaxError: Unexpected token ';'", batch=3)
    print("seed 完成：%d 批 / %d 篇 → progress.json" % (len(batches), len(items)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--from", dest="frm", type=int, default=0)
    ap.add_argument("--only", type=int, default=0)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--seed", action="store_true")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--limit", type=int, default=0, help="只跑前 N 批，用于试跑")
    a = ap.parse_args()

    cfg = load_cfg()
    os.makedirs(REPORTS, exist_ok=True)
    blog = os.path.abspath(os.path.join(BASE, cfg.get("blog_dir", "../blog")))

    if a.seed:
        seed_mode(cfg)
        return

    items = enumerate_files(blog)
    batches = make_batches(items, cfg.get("batch_size", 10))
    if a.list:
        for b in batches:
            print("%02d  %-28s %d 篇  %s" % (b["no"], b["group"], len(b["files"]), b["files"][0].split("/")[-1]))
        print("合计 %d 批 / %d 篇" % (len(batches), len(items)))
        return

    from checker import Checker
    checker = Checker(cfg, blog)
    _state.clear()
    _state.update(new_state(batches, cfg))
    _state["state"] = "running"
    _state["started_at"] = now()

    sel = []
    for b in batches:
        if a.only:
            if b["no"] == a.only:
                sel.append(b)
            continue
        if a.frm and b["no"] < a.frm:
            continue
        done = os.path.exists(os.path.join(REPORTS, "batch_%02d.done" % b["no"]))
        if done and not a.force:
            print("  ⏭️ 批次 %02d 已完成，跳过（--force 可重跑）" % b["no"], flush=True)
            continue
        sel.append(b)
    if a.limit:
        sel = sel[:a.limit]
    if not sel:
        print("没有要跑的批次。", flush=True)
        return

    print("目标：%d 批 / %d 篇，本次跑 %d 批，并发 %d，图片 %s" % (
        len(batches), len(items), len(sel), cfg.get("workers", 4),
        ",".join(sorted(set(cfg["images"].values())))), flush=True)
    emit_event("info", "开始执行：本次 %d 批" % len(sel))

    # 续跑时把已完成批次的历史结果补进 state，页面总数才对得上
    for b in batches:
        if b in sel:
            continue
        jp = os.path.join(REPORTS, "batch_%02d.json" % b["no"])
        if not os.path.exists(jp):
            continue
        try:
            with open(jp, "r", encoding="utf-8") as f:
                old = json.load(f)
        except Exception:
            continue
        bs = _state["batches"][b["no"] - 1]
        bs["state"] = "done"
        bs["items"] = old.get("items", [])
        bs["duration"] = old.get("duration")
        for it in bs["items"]:
            bs[it["state"]] = bs.get(it["state"], 0) + 1
            _state["counts"][it["state"]] = _state["counts"].get(it["state"], 0) + 1
            _state["done_count"] += 1
            if it.get("p0"):
                _state["p0_list"].append({"file": it["file"], "batch": b["no"],
                                          "issues": [p.get("msg") for p in it["p0"][:3]]})
    dump_progress()

    for b in sel:
        run_batch(b, checker, cfg, len(batches))
        write_summary(_state, cfg)

    _state["state"] = "done"
    _state["elapsed"] = round(now() - _state["started_at"], 1)
    _state["eta"] = 0
    dump_progress()
    write_summary(_state, cfg)
    c = _state["counts"]
    print("\n=== 全部完成 ===")
    print("总 %d 篇：通过 %d · 跳过 %d · P1 %d · P0 %d · 总耗时 %.1fs" % (
        _state["total"], c.get("pass", 0), c.get("skip", 0), c.get("p1", 0), c.get("p0", 0),
        now() - _state["started_at"]))
    print("汇总 → %s" % SUMMARY, flush=True)
    print("页面 → http://127.0.0.1:%d/" % cfg.get("port", 45160), flush=True)


if __name__ == "__main__":
    main()

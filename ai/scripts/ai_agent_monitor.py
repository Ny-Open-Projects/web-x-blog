#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""AI Agent 课程博客重写 · 实时进度看板。

纯标准库实现（无第三方依赖），只读外接盘上的课程目录，不写任何东西。

- `/`          看板页面（8 秒自动刷新）
- `/api/state` JSON 状态快照
- `/api/state?chapter=10` 只看某章

用法:
  python3 ai/scripts/ai_agent_monitor.py --port 8903
  python3 ai/scripts/ai_agent_monitor.py --port 8903 --daemon   # 后台跑，PID 落在 /tmp
"""
import argparse
import json
import os
import re
import sys
import threading
import time
from collections import Counter, defaultdict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = (
    "/Volumes/XDISK X9/学习/AI/done/other/xxx/"
    "慕课网体系课-AI Agent全栈开发工程师【完结】"
)
PROGRESS = os.path.join(ROOT, "target_v2", "_PROGRESS.md")
V2 = os.path.join(ROOT, "target_v2")
MP4MAP = os.path.join(ROOT, "graph", "mp4_blog_map.json")
LEDGER = os.path.join(ROOT, "graph", "code_ledger.json")

STATUSES = ("pending", "done", "skip", "inprog")
LOCK = threading.Lock()
_QUALITY_CACHE = {"ts": 0.0, "data": None}


def quality_snapshot():
    """全库回归体检（双门禁 + 残留占位），结果缓存 60 秒。"""
    now = time.time()
    if _QUALITY_CACHE["data"] is not None and now - _QUALITY_CACHE["ts"] < 60:
        return _QUALITY_CACHE["data"]
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from ai_agent_corpus_check import main as _cc
        import io
        import contextlib
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = _cc([])
    except Exception as e:
        data = {"ok": False, "error": str(e)}
        _QUALITY_CACHE.update({"ts": now, "data": data})
        return data
    out = buf.getvalue()
    checked = 0
    m = re.search(r"检查 (\d+) 篇", out)
    if m:
        checked = int(m.group(1))
    fails = []
    for line in out.splitlines():
        if line.startswith("  ") and re.match(r"\s+\d+-\d+-\d+\s", line):
            fails.append(line.strip())
    data = {"ok": rc == 0, "checked": checked, "failed": len(fails),
            "failures": fails[:20], "total_fail": len(fails)}
    _QUALITY_CACHE.update({"ts": now, "data": data})
    return data


def natkey(lid):
    return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", lid)]


def read_rows():
    rows = []
    if not os.path.exists(PROGRESS):
        return rows
    for line in open(PROGRESS, encoding="utf-8"):
        if not line.startswith("|"):
            continue
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if len(c) < 5 or c[0] not in STATUSES:
            continue
        rows.append({"status": c[0], "lid": c[1], "title": c[2],
                     "blocks": c[3], "out": c[4]})
    return rows


def load_map():
    try:
        return {r["lesson_id"]: r for r in json.load(open(MP4MAP, encoding="utf-8"))}
    except Exception:
        return {}


def load_blocks():
    try:
        led = json.load(open(LEDGER, encoding="utf-8"))
        return {k: len(v.get("blocks", [])) for k, v in led.items()}
    except Exception:
        return {}


def build_state():
    rows = read_rows()
    if not rows:
        return {"ok": False, "error": "读不到断点表：%s" % PROGRESS,
                "drive": os.path.exists(ROOT)}
    mp = load_map()
    blocks = load_blocks()

    # 目标文件实际大小与落盘时间
    files = {}
    for r in rows:
        rec = mp.get(r["lid"])
        if not rec:
            continue
        p = os.path.join(V2, rec["blog"])
        try:
            st = os.stat(p)
            files[r["lid"]] = {"size": st.st_size, "mtime": st.st_mtime, "path": rec["blog"]}
        except OSError:
            files[r["lid"]] = None

    cnt = Counter(r["status"] for r in rows)
    total = len(rows)
    done = cnt.get("done", 0)
    skip = cnt.get("skip", 0)
    inp = cnt.get("inprog", 0)
    pend = cnt.get("pending", 0)
    finished = done + skip

    # 分章
    chap = defaultdict(Counter)
    for r in rows:
        chap[r["lid"].split("-")[0]][r["status"]] += 1
    chapters = []
    for key in sorted(chap, key=lambda k: natkey(k + "-0")):
        c = chap[key]
        t = sum(c.values())
        fin = c.get("done", 0) + c.get("skip", 0)
        chapters.append({
            "chapter": key, "total": t, "done": c.get("done", 0),
            "skip": c.get("skip", 0), "inprog": c.get("inprog", 0),
            "pending": c.get("pending", 0), "pct": int(100 * fin / t) if t else 0,
        })

    # 在跑
    running = []
    now = time.time()
    for r in rows:
        if r["status"] != "inprog":
            continue
        f = files.get(r["lid"])
        running.append({
            "lid": r["lid"], "title": r["title"],
            "blocks": blocks.get(r["lid"], r["blocks"]),
            "has_file": bool(f),
            "size": f["size"] if f else 0,
            "mtime": f["mtime"] if f else 0,
            "idle_min": int((now - f["mtime"]) / 60) if f else -1,
        })

    # 最近完成（按文件落盘时间倒序）
    recent = []
    for r in rows:
        if r["status"] != "done":
            continue
        f = files.get(r["lid"])
        if not f:
            continue
        recent.append({"lid": r["lid"], "title": r["title"], "size": f["size"],
                       "mtime": f["mtime"], "path": f["path"]})
    recent.sort(key=lambda x: -x["mtime"])
    recent = recent[:25]

    # 速率：最近 1 小时 / 3 小时
    hour_ago, three_ago = now - 3600, now - 10800
    per_hour = sum(1 for x in recent if x["mtime"] >= hour_ago)
    per_3h = sum(1 for x in recent if x["mtime"] >= three_ago)
    rate = per_3h / 3.0 if per_3h else (per_hour / 1.0 if per_hour else 0.0)
    eta_min = int((pend / rate) / 60 * 60) if rate > 0 else -1

    # 待写队列
    queue = []
    for r in sorted([x for x in rows if x["status"] == "pending"], key=lambda x: natkey(x["lid"])):
        queue.append({"lid": r["lid"], "title": r["title"],
                      "blocks": blocks.get(r["lid"], r["blocks"]),
                      "skip": bool(re.search(r"(概述|小结|总结|导学|课程介绍|章节介绍)", r["title"]))})
        if len(queue) >= 15:
            break

    return {
        "ok": True,
        "ts": now,
        "quality": quality_snapshot(),
        "total": total, "done": done, "skip": skip, "inprog": inp, "pending": pend,
        "finished": finished,
        "pct": round(100.0 * finished / total, 1) if total else 0,
        "articles_pct": round(100.0 * done / total, 1) if total else 0,
        "bytes": sum(f["size"] for f in files.values() if f),
        "chapters": chapters,
        "running": running,
        "recent": recent,
        "queue": queue,
        "rate_per_hour": round(rate, 1),
        "per_hour": per_hour,
        "eta_min": eta_min,
        "drive": os.path.exists(ROOT),
    }


HTML = r"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>AI Agent 课程博客重写 · 实时进度</title>
<style>
  :root{
    --bg:#0e1117; --panel:#161b22; --line:#232a33; --txt:#e6edf3; --dim:#8b949e;
    --ok:#3fb950; --skip:#6e7681; --run:#d29922; --pend:#58a6ff; --accent:#a371f7;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--txt);
       font:14px/1.6 -apple-system,"PingFang SC","Helvetica Neue",Arial,sans-serif;}
  .wrap{max-width:1280px;margin:0 auto;padding:24px 20px 60px}
  header{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:4px}
  h1{font-size:20px;margin:0;font-weight:600}
  .sub{color:var(--dim);font-size:13px}
  .live{margin-left:auto;font-size:12px;color:var(--dim)}
  .dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--ok);
       margin-right:6px;animation:p 1.6s infinite}
  @keyframes p{0%,100%{opacity:1}50%{opacity:.25}}
  .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:18px 0}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px 16px}
  .card .k{color:var(--dim);font-size:12px}
  .card .v{font-size:26px;font-weight:650;margin-top:2px;letter-spacing:-.5px}
  .card .u{font-size:12px;color:var(--dim);font-weight:400;margin-left:4px}
  .bar{height:10px;background:#0b0e14;border:1px solid var(--line);border-radius:6px;
       overflow:hidden;display:flex;margin:6px 0 10px}
  .bar i{display:block;height:100%}
  .b-done{background:var(--ok)} .b-skip{background:var(--skip)}
  .b-inprog{background:var(--run)} .b-pend{background:transparent}
  .grid{display:grid;grid-template-columns:1.15fr .85fr;gap:16px}
  @media(max-width:900px){.grid{grid-template-columns:1fr}}
  section{background:var(--panel);border:1px solid var(--line);border-radius:10px;
          padding:14px 16px 16px;margin-bottom:16px}
  section h2{font-size:14px;margin:0 0 10px;color:var(--txt);font-weight:600}
  section h2 span{color:var(--dim);font-weight:400;font-size:12px;margin-left:6px}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th,td{text-align:left;padding:5px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
  th{color:var(--dim);font-weight:500;font-size:12px}
  td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
  tbody tr:last-child td{border-bottom:none}
  .mini{height:7px;background:#0b0e14;border-radius:4px;overflow:hidden;min-width:90px;display:flex}
  .mini i{display:block;height:100%}
  .tag{display:inline-block;padding:1px 7px;border-radius:20px;font-size:11px;border:1px solid}
  .t-done{color:var(--ok);border-color:#1d4429} .t-skip{color:var(--skip);border-color:#30363d}
  .t-inprog{color:var(--run);border-color:#4d3a12} .t-pend{color:var(--pend);border-color:#1f3d5c}
  .title{white-space:normal;max-width:420px}
  .muted{color:var(--dim)}
  .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px}
  .err{background:#3d1418;border:1px solid #6e2229;color:#ffb4ab;padding:14px 16px;border-radius:10px}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>AI Agent 课程博客重写 · 实时进度</h1>
    <span class="sub" id="sub">加载中…</span>
    <span class="live"><span class="dot"></span><span id="tick">--</span></span>
  </header>
  <div id="app"></div>
</div>
<script>
const fmtSize=b=>b>1048576?(b/1048576).toFixed(1)+' MB':b>1024?(b/1024).toFixed(1)+' KB':b+' B';
const fmtTime=t=>{const d=new Date(t*1000);const p=n=>String(n).padStart(2,'0');
  return p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes());};
const fmtEta=m=>m<0?'--':(m<60?m+' 分钟':(m/60).toFixed(1)+' 小时');
async function tick(){
  try{
    const r=await fetch('/api/state',{cache:'no-store'});
    const s=await r.json();
    if(!s.ok){document.getElementById('app').innerHTML='<div class="err">'+s.error+'</div>';return;}
    document.getElementById('sub').textContent=
      '全库 '+s.total+' 讲 · 已成稿 '+s.done+' · 跳过 '+s.skip+' · 在跑 '+s.inprog+' · 待写 '+s.pending;
    document.getElementById('tick').textContent='刷新于 '+fmtTime(s.ts);
    const pctw=100*s.finished/s.total, pctd=100*s.done/s.total;
    const ch=s.chapters.map(c=>`<tr>
        <td class="mono">${c.chapter}</td>
        <td class="num">${c.done}</td><td class="num">${c.skip}</td>
        <td class="num">${c.inprog||''}</td><td class="num">${c.pending||''}</td>
        <td style="width:38%"><div class="mini">
          <i style="width:${100*c.done/c.total}%;background:var(--ok)"></i>
          <i style="width:${100*c.skip/c.total}%;background:var(--skip)"></i></div></td>
        <td class="num">${c.pct}%</td></tr>`).join('');
    const run=s.running.map(r=>`<tr>
        <td class="mono">${r.lid}</td><td class="title">${r.title}</td>
        <td class="num">${r.blocks}</td>
        <td>${r.has_file?'<span class="tag t-inprog">已落盘 '+fmtSize(r.size)+'</span>'
                          :'<span class="tag t-inprog">读取中</span>'}</td>
        <td class="num muted">${r.idle_min<0?'--':r.idle_min+' 分钟未动'}</td></tr>`).join('')
        ||'<tr><td colspan="5" class="muted">当前没有在跑的讲次</td></tr>';
    const rec=s.recent.map(r=>`<tr>
        <td class="mono">${r.lid}</td><td class="title">${r.title}</td>
        <td class="num">${fmtSize(r.size)}</td><td class="num muted">${fmtTime(r.mtime)}</td></tr>`).join('');
    const q=s.queue.map(r=>`<tr>
        <td class="mono">${r.lid}</td><td class="title">${r.title}</td>
        <td class="num">${r.blocks}</td>
        <td>${r.skip?'<span class="tag t-skip">将标 skip</span>':'<span class="tag t-pend">待写</span>'}</td></tr>`).join('');
    document.getElementById('app').innerHTML=`
      <div class="cards">
        <div class="card"><div class="k">已成稿</div><div class="v">${s.done}<span class="u">/ ${s.total}</span></div></div>
        <div class="card"><div class="k">处理完成率</div><div class="v">${s.pct}<span class="u">%</span></div></div>
        <div class="card"><div class="k">在跑</div><div class="v" style="color:var(--run)">${s.inprog}</div></div>
        <div class="card"><div class="k">待写</div><div class="v" style="color:var(--pend)">${s.pending}</div></div>
        <div class="card"><div class="k">近 3 小时速率</div><div class="v">${s.rate_per_hour}<span class="u">篇/小时</span></div></div>
        <div class="card"><div class="k">按当前速率预计剩余</div><div class="v">${fmtEta(s.eta_min)}</div></div>
        <div class="card"><div class="k">成稿总字节</div><div class="v">${fmtSize(s.bytes)}</div></div>
        <div class="card"><div class="k">回归体检</div><div class="v" style="color:${s.quality&&s.quality.ok?'var(--ok)':(s.quality?'var(--run)':'var(--dim)')}">
          ${s.quality?((s.quality.failed?s.quality.failed:s.quality.checked)+' / '+s.quality.checked):'--'}<span class="u">篇通过</span></div></div>
      </div>
      <div class="bar">
        <i class="b-done" style="width:${pctd}%"></i>
        <i class="b-skip" style="width:${pctw-pctd}%"></i>
      </div>
      <div class="grid">
        <div>
          <section><h2>分章进度 <span>done / skip / 在跑 / 待写</span></h2>
            <table><thead><tr><th>章</th><th class="num">成稿</th><th class="num">跳过</th>
            <th class="num">在跑</th><th class="num">待写</th><th>进度</th><th class="num">%</th></tr></thead>
            <tbody>${ch}</tbody></table></section>
          <section><h2>最近完成 <span>按落盘时间倒序，最多 25 篇</span></h2>
            <table><thead><tr><th>讲次</th><th>标题</th><th class="num">字节</th><th class="num">时间</th></tr></thead>
            <tbody>${rec}</tbody></table></section>
        </div>
        <div>
          <section><h2>正在写 <span>inprog</span></h2>
            <table><thead><tr><th>讲次</th><th>标题</th><th class="num">块</th><th>状态</th><th class="num">空闲</th></tr></thead>
            <tbody>${run}</tbody></table></section>
          <section><h2>回归体检 <span>双门禁 + 残留占位，60 秒刷新</span></h2>
            ${s.quality?((s.quality.ok?'<div style="color:var(--ok);padding:6px 0">[OK] 已检查 '+s.quality.checked+' 篇，全部通过</div>'
              :'<div style="color:var(--run);padding:6px 0">有 '+s.quality.failed+' 篇不过（多为旧批次遗留）</div><table><tbody>'
               +s.quality.failures.map(f=>'<tr><td class="mono">'+f.split(/\s+/)[0]+'</td><td class="title">'+f.split(/\s+/).slice(1).join(' ')+'</td></tr>').join('')
               +'</tbody></table>')):'<div class="muted">体检未运行</div>'}
          </section>
          <section><h2>待写队列 <span>自然序前 15</span></h2>
            <table><thead><tr><th>讲次</th><th>标题</th><th class="num">块</th><th>判定</th></tr></thead>
            <tbody>${q}</tbody></table></section>
        </div>
      </div>`;
  }catch(e){document.getElementById('app').innerHTML='<div class="err">看板取数失败：'+e.message+'</div>';}
}
tick();setInterval(tick,8000);
</script>
</body></html>
"""


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        pass

    def _send(self, code, body, ctype):
        data = body.encode("utf-8") if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path in ("/", "/index.html"):
            self._send(200, HTML, "text/html; charset=utf-8")
        elif path == "/api/state":
            with LOCK:
                state = build_state()
            self._send(200, json.dumps(state, ensure_ascii=False),
                       "application/json; charset=utf-8")
        elif path == "/healthz":
            self._send(200, "ok", "text/plain; charset=utf-8")
        else:
            self._send(404, "not found", "text/plain; charset=utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8903)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--daemon", action="store_true", help="后台运行，PID 写 /tmp/ai_agent_monitor.pid")
    args = ap.parse_args()

    if args.daemon:
        pidfile = "/tmp/ai_agent_monitor.pid"
        if os.path.exists(pidfile):
            try:
                pid = int(open(pidfile).read().strip())
                os.kill(pid, 0)
                print("[SKIP] 已在运行 pid=%d" % pid)
                return
            except Exception:
                pass
        log = open("/tmp/ai_agent_monitor.log", "ab")
        if os.fork() > 0:
            print("[OK] 已后台启动，日志 /tmp/ai_agent_monitor.log")
            return
        os.setsid()
        with open(pidfile, "w") as f:
            f.write(str(os.getpid()))
        devnull = open(os.devnull, "r")
        os.dup2(devnull.fileno(), 0)
        log.fileno()
        os.dup2(log.fileno(), 1)
        os.dup2(log.fileno(), 2)

    srv = ThreadingHTTPServer((args.host, args.port), Handler)
    print("[OK] AI Agent 博客重写看板: http://%s:%d/" % (args.host, args.port), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()

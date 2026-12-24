# -*- coding: utf-8 -*-
"""
进度页服务：标准库 http.server，只绑 127.0.0.1:45160
GET /                -> dashboard.html
GET /api/progress    -> progress.json
GET /api/events      -> events.jsonl 尾部 N 行
GET /api/report?batch=NN -> reports/batch_NN.json
GET /api/reportmd?batch=NN -> reports/batch_NN.md（纯文本）
GET /api/summary     -> SUMMARY.md（纯文本）
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

BASE = os.path.dirname(os.path.abspath(__file__))
REPORTS = os.path.join(BASE, "reports")
PROG = os.path.join(BASE, "progress.json")
EVTS = os.path.join(BASE, "events.jsonl")

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def load_cfg():
    try:
        with open(os.path.join(BASE, "config.json"), "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


CFG = load_cfg()
PORT = int(CFG.get("port", 45160))
HOST = CFG.get("bind", "127.0.0.1")


class H(BaseHTTPRequestHandler):
    server_version = "vld/1.0"

    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype="application/json; charset=utf-8"):
        b = body if isinstance(body, bytes) else str(body).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.end_headers()
        try:
            self.wfile.write(b)
        except (BrokenPipeError, ConnectionAbortedError):
            pass

    def do_GET(self):
        u = urlparse(self.path)
        p, q = u.path, parse_qs(u.query)
        if p in ("/", "/index.html"):
            fp = os.path.join(BASE, "dashboard.html")
            if os.path.exists(fp):
                with open(fp, "rb") as f:
                    self._send(200, f.read(), "text/html; charset=utf-8")
            else:
                self._send(404, "dashboard.html 不存在", "text/plain; charset=utf-8")
        elif p == "/api/progress":
            if os.path.exists(PROG):
                with open(PROG, "rb") as f:
                    self._send(200, f.read())
            else:
                self._send(200, json.dumps({"state": "idle"}, ensure_ascii=False))
        elif p == "/api/events":
            n = int(q.get("limit", ["60"])[0])
            lines = []
            if os.path.exists(EVTS):
                with open(EVTS, "r", encoding="utf-8", errors="replace") as f:
                    lines = f.readlines()[-n:]
            recs = []
            for l in lines:
                try:
                    recs.append(json.loads(l))
                except Exception:
                    pass
            self._send(200, json.dumps(recs, ensure_ascii=False))
        elif p == "/api/report":
            no = int(q.get("batch", ["0"])[0])
            fp = os.path.join(REPORTS, "batch_%02d.json" % no)
            if os.path.exists(fp):
                with open(fp, "rb") as f:
                    self._send(200, f.read())
            else:
                self._send(404, json.dumps({"error": "not found"}, ensure_ascii=False))
        elif p == "/api/reportmd":
            no = int(q.get("batch", ["0"])[0])
            fp = os.path.join(REPORTS, "batch_%02d.md" % no)
            if os.path.exists(fp):
                with open(fp, "r", encoding="utf-8", errors="replace") as f:
                    self._send(200, f.read(), "text/plain; charset=utf-8")
            else:
                self._send(404, "无此批次报告", "text/plain; charset=utf-8")
        elif p == "/api/summary":
            fp = os.path.join(BASE, "SUMMARY.md")
            if os.path.exists(fp):
                with open(fp, "r", encoding="utf-8", errors="replace") as f:
                    self._send(200, f.read(), "text/plain; charset=utf-8")
            else:
                self._send(404, "汇总还没生成", "text/plain; charset=utf-8")
        elif p == "/health":
            self._send(200, json.dumps({"ok": True, "port": PORT}, ensure_ascii=False))
        else:
            self._send(404, "not found", "text/plain; charset=utf-8")


def main():
    srv = ThreadingHTTPServer((HOST, PORT), H)
    print("监控页：http://%s:%d/" % (HOST, PORT), flush=True)
    print("只监听本机，按 Ctrl+C 停止", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()

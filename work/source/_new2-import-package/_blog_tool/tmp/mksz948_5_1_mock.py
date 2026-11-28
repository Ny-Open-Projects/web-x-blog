# -*- coding: utf-8 -*-
"""Mock OpenAI-compatible chat completions server (deepseek style).
Listens on 0.0.0.0:28890, answers POST /v1/chat/completions.
The reply content echoes whether a system prompt was present and repeats
the last user message, so the e2e call chain is verifiable."""
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

LAST_REQ = {}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def read_chunked(self):
        chunks = []
        while True:
            line = self.rfile.readline().strip()
            size = int(line.split(b";")[0], 16)
            if size == 0:
                self.rfile.readline()
                break
            chunks.append(self.rfile.read(size))
            self.rfile.readline()
        return b"".join(chunks)

    def do_POST(self):
        if self.headers.get("Transfer-Encoding", "").lower() == "chunked":
            body = self.read_chunked()
        else:
            n = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(n)
        if self.path.endswith("/chat/completions"):
            try:
                data = json.loads(body.decode("utf-8"))
            except Exception:
                data = {}
            print("RAWPATH:", self.path, "| CL:", self.headers.get("Content-Length"), "| TE:", self.headers.get("Transfer-Encoding"), "| RAWBODY:", body.decode("utf-8", "replace")[:500])
            sys.stdout.flush()
            msgs = data.get("messages", [])
            sysmsg = next((m for m in msgs if m.get("role") == "system"), None)
            usermsg = next(
                (m["content"] for m in reversed(msgs) if m.get("role") == "user"), "")
            LAST_REQ["has_system"] = sysmsg is not None
            LAST_REQ["system"] = (sysmsg or {}).get("content", "")
            LAST_REQ["user"] = usermsg
            reply = "mock-ok | has_system=%s | user=%s" % (sysmsg is not None, usermsg)
            resp = {
                "id": "chatcmpl-1",
                "object": "chat.completion",
                "created": 1700000000,
                "model": data.get("model", "deepseek-chat"),
                "choices": [{
                    "index": 0,
                    "message": {"role": "assistant", "content": reply},
                    "finish_reason": "stop",
                }],
                "usage": {"prompt_tokens": 10, "completion_tokens": 10,
                          "total_tokens": 20},
            }
            raw = json.dumps(resp, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
        else:
            self.send_response(404)
            self.end_headers()


def start_mock(port=28890):
    srv = HTTPServer(("0.0.0.0", port), Handler)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv


if __name__ == "__main__":
    start_mock()
    print("mock listening on 28890")
    while True:
        time.sleep(1)

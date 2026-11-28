# -*- coding: utf-8 -*-
"""OpenAI-compatible mock for lesson 5-5; same as 5-2 mock but also
records the requested model so .env-driven model switching is verifiable."""
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

LAST_REQ = {}


def read_chunked(handler):
    chunks = []
    while True:
        line = handler.rfile.readline().strip()
        size = int(line.split(b";")[0], 16)
        if size == 0:
            handler.rfile.readline()
            break
        chunks.append(handler.rfile.read(size))
        handler.rfile.readline()
    return b"".join(chunks)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        pass

    def do_POST(self):
        if self.headers.get("Transfer-Encoding", "").lower() == "chunked":
            body = read_chunked(self)
        else:
            n = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(n)
        # strict path: mimic DashScope which serves /v1/chat/completions only;
        # a base-url already containing /v1 produces /v1/v1/... -> real 404
        if self.path != "/v1/chat/completions":
            LAST_REQ["path"] = self.path
            LAST_REQ["status"] = 404
            print("MOCKREQ path=%s -> 404" % self.path)
            sys.stdout.flush()
            self.send_response(404)
            self.send_header("Content-Type", "application/json")
            raw = b'{"error":{"message":"Not Found"}}'
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return
        try:
            data = json.loads(body.decode("utf-8"))
        except Exception:
            data = {}
        msgs = data.get("messages", [])
        sysmsg = next((m for m in msgs if m.get("role") == "system"), None)
        usermsg = next(
            (m["content"] for m in reversed(msgs) if m.get("role") == "user"), "")
        LAST_REQ["stream"] = data.get("stream", False)
        LAST_REQ["model"] = data.get("model", "")
        LAST_REQ["has_system"] = sysmsg is not None
        LAST_REQ["user"] = usermsg
        LAST_REQ["path"] = self.path
        LAST_REQ["status"] = 200
        print("MOCKREQ path=%s stream=%s model=%s has_system=%s user=%s" % (
            self.path, data.get("stream", False), data.get("model", ""),
            sysmsg is not None, usermsg))
        sys.stdout.flush()
        reply = "你好，我是拉狗狗，你的智能助手，可以随时帮你解答问题。"
        if data.get("stream"):
            self.send_stream_reply(reply, data)
        else:
            self.send_plain_reply(reply, data)

    def send_plain_reply(self, reply, data):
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

    def send_stream_reply(self, reply, data):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Transfer-Encoding", "chunked")
        self.end_headers()
        pieces = [reply[i:i + 3] for i in range(0, len(reply), 3)]
        pieces = pieces + [""]
        for i, piece in enumerate(pieces):
            finished = i == len(pieces) - 1
            delta = {} if finished else {"content": piece}
            chunk = {
                "id": "chatcmpl-1",
                "object": "chat.completion.chunk",
                "created": 1700000000,
                "model": data.get("model", "deepseek-chat"),
                "choices": [{
                    "index": 0,
                    "delta": delta,
                    "finish_reason": "stop" if finished else None,
                }],
            }
            line = b"data: " + json.dumps(
                chunk, ensure_ascii=False).encode("utf-8") + b"\n\n"
            hexlen = format(len(line), "x").encode() + b"\r\n"
            self.wfile.write(hexlen + line + b"\r\n")
            self.wfile.flush()
            time.sleep(1.0)
        done = b"data: [DONE]\n\n"
        hexdone = format(len(done), "x").encode() + b"\r\n"
        self.wfile.write(hexdone + done + b"\r\n")
        self.wfile.write(b"0\r\n\r\n")
        self.wfile.flush()


def start_mock(port=28895):
    srv = HTTPServer(("0.0.0.0", port), Handler)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv

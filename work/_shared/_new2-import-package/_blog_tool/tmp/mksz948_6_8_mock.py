# -*- coding: utf-8 -*-
"""OpenAI-compatible mock for lesson 6-8: replies with a Markdown-formatted
answer (headers, java code fence, ordered list, bold) so the finish-frame
payload contains real Markdown for the marked.js conversion demo."""
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

LAST_REQ = {}

REPLY = """## Java 九九乘法表

下面是用 Java 编写的九九乘法表程序：

```java
public class MultiplicationTable {
    public static void main(String[] args) {
        for (int i = 1; i <= 9; i++) {
            for (int j = 1; j <= i; j++) {
                System.out.print(j + "*" + i + "=" + (i * j) + " ");
            }
            System.out.println();
        }
    }
}
```

**程序说明**：

1. 使用双重循环结构；
2. 输出格式为 i*j=结果；
3. 输出示例：1*1=1，1*2=2，... 9*9=81；
4. 变体：想更美观可用 printf 对齐输出。"""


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
        if not self.path.endswith("/v1/chat/completions"):
            self.send_response(404)
            self.end_headers()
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
        LAST_REQ["user"] = usermsg
        print("MOCKREQ stream=%s user=%s" % (data.get("stream", False), usermsg))
        sys.stdout.flush()
        if data.get("stream"):
            self.send_stream_reply(REPLY, data)
        else:
            self.send_plain_reply(REPLY, data)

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
        pieces = [reply[i:i + 12] for i in range(0, len(reply), 12)]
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
            time.sleep(0.2)
        done = b"data: [DONE]\n\n"
        hexdone = format(len(done), "x").encode() + b"\r\n"
        self.wfile.write(hexdone + done + b"\r\n")
        self.wfile.write(b"0\r\n\r\n")
        self.wfile.flush()


def start_mock(port=28900):
    srv = HTTPServer(("0.0.0.0", port), Handler)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv

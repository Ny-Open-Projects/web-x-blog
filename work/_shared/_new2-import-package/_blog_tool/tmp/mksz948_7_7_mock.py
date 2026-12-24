# -*- coding: utf-8 -*-
"""OpenAI-compatible mock for lesson 7-7: lexical embeddings + a chat model
that ANSWERS FROM CONTEXT. The assembled RAG prompt arrives as the user
message; the mock reads the 【上下文】 block and answers only when the
context actually contains the answer keywords - otherwise it replies
不知道, mirroring the ragPROMPT's constraint."""
import base64
import json
import struct
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LAST_REQ = {}

VOCAB = [
    "年假", "入职", "报销", "发票", "机房", "门禁", "出差", "工牌", "审批",
    "亮度", "屏幕", "调整", "电池", "充电", "续航", "iphone", "相机", "拍照",
    "音量", "重启", "面容", "解锁", "wifi", "还原", "员工", "手册", "公司",
    "考勤", "流程", "手机", "信息安全", "密码", "验证", "天气",
]
DIM = len(VOCAB)

ANSWER_BRIGHTNESS = "进入设置-显示与亮度，拖动亮度滑条即可调整屏幕亮度。"
ANSWER_SECURITY = "使用强密码并开启双重验证，不要在公共wifi下登录敏感账号，定期检查登录设备。"


def embed_one(text):
    low = text.lower()
    v = [0.0] * DIM
    for i, w in enumerate(VOCAB):
        cnt = 0
        idx = 0
        while True:
            idx = low.find(w.lower(), idx)
            if idx < 0:
                break
            cnt += 1
            idx += len(w)
        v[i] = float(cnt)
    norm = sum(x * x for x in v) ** 0.5
    if norm > 0:
        v = [x / norm for x in v]
    return v


def answer_from_context(prompt):
    """Mimic an LLM reading the RAG prompt: ground the answer in the
    【上下文】 block; if the question is not covered, say 不知道."""
    if "【上下文】" not in prompt:
        return "不知道。"
    # split question part (after 【问题】 marker)
    qpart = prompt.split("【问题】")[-1] if "【问题】" in prompt else ""
    if "亮度" in qpart and "亮度滑条" in prompt:
        return ANSWER_BRIGHTNESS
    if ("信息安全" in qpart or "密码" in qpart) and "强密码" in prompt:
        return ANSWER_SECURITY
    return "不知道。"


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
        try:
            data = json.loads(body.decode("utf-8"))
        except Exception:
            data = {}

        if self.path.endswith("/v1/embeddings"):
            inputs = data.get("input", [])
            if isinstance(inputs, str):
                inputs = [inputs]
            enc = data.get("encoding_format", "float")
            items = []
            for i, text in enumerate(inputs):
                vec = embed_one(str(text))
                if enc == "base64":
                    payload = base64.b64encode(
                        struct.pack("<%df" % len(vec), *vec)).decode()
                    items.append({"object": "embedding", "index": i,
                                  "embedding": payload})
                else:
                    items.append({"object": "embedding", "index": i,
                                  "embedding": vec})
            resp = {"object": "list", "data": items,
                    "model": data.get("model", "deepseek-chat"),
                    "usage": {"prompt_tokens": 1, "total_tokens": 1}}
            self._json(200, resp)
            LAST_REQ["embeddings"] = len(inputs)
            print("MOCKEMB n=%s enc=%s" % (len(inputs), enc))
            sys.stdout.flush()
            return

        if not self.path.endswith("/v1/chat/completions"):
            self._json(404, {"error": {"message": "Not Found"}})
            return
        msgs = data.get("messages", [])
        usermsg = next((m["content"] for m in reversed(msgs)
                        if m.get("role") == "user"), "")
        LAST_REQ["stream"] = data.get("stream", False)
        LAST_REQ["prompt"] = usermsg
        LAST_REQ["has_context"] = "【上下文】" in usermsg
        reply = answer_from_context(usermsg)
        LAST_REQ["reply"] = reply
        print("MOCKREQ t=%s stream=%s has_context=%s | reply=%s" % (
            time.strftime("%H:%M:%S"), data.get("stream", False),
            LAST_REQ["has_context"], reply))
        sys.stdout.flush()
        if data.get("stream"):
            self._stream_reply(reply, data)
        else:
            resp = {
                "id": "chatcmpl-1", "object": "chat.completion",
                "created": 1700000000,
                "model": data.get("model", "deepseek-chat"),
                "choices": [{"index": 0,
                             "message": {"role": "assistant", "content": reply},
                             "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 10, "completion_tokens": 10,
                          "total_tokens": 20},
            }
            self._json(200, resp)

    def _json(self, code, obj):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _stream_reply(self, reply, data):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Transfer-Encoding", "chunked")
        self.end_headers()
        pieces = [reply[i:i + 12] for i in range(0, len(reply), 12)] + [""]
        for i, piece in enumerate(pieces):
            finished = i == len(pieces) - 1
            delta = {} if finished else {"content": piece}
            chunk = {
                "id": "chatcmpl-1", "object": "chat.completion.chunk",
                "created": 1700000000,
                "model": data.get("model", "deepseek-chat"),
                "choices": [{"index": 0, "delta": delta,
                             "finish_reason": "stop" if finished else None}],
            }
            line = b"data: " + json.dumps(
                chunk, ensure_ascii=False).encode("utf-8") + b"\n\n"
            self.wfile.write(format(len(line), "x").encode() + b"\r\n" + line + b"\r\n")
            self.wfile.flush()
            time.sleep(0.05)
        done = b"data: [DONE]\n\n"
        self.wfile.write(format(len(done), "x").encode() + b"\r\n" + done + b"\r\n")
        self.wfile.write(b"0\r\n\r\n")
        self.wfile.flush()


def start_mock(port=28903):
    srv = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv

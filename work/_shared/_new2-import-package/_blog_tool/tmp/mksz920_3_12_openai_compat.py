# -*- coding: utf-8 -*-
"""本地起一个「OpenAI 兼容」玩具服务，并用流式方式调用它（纯标准库）。

模拟 Ollama / 讯飞星火等提供的 OpenAI 兼容接口模式：
- 服务端：POST /v1/chat/completions，校验 Authorization 头存在（值随意），
  按 SSE 风格返回 data: {...} 增量块，最后 data: [DONE]；
- 客户端：urllib 发送 JSON（base_url 指向本地端口，api_key 占位即可），
  逐块解析 delta.content，拼出完整回答。
回复内容由玩具服务生成（固定文本分段推送），不伪造任何真实大模型输出。
"""

import io
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

REPLY = "你好！我是部署在本机的玩具模型，这段话被切成小块、以流式方式推送给你。"


class CompatHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/v1/chat/completions":
            self.send_error(404)
            return
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            self.send_error(401, "missing bearer token")
            return
        length = int(self.headers.get("Content-Length", 0))
        payload = json.loads(self.rfile.read(length).decode("utf-8"))
        model = payload.get("model", "unknown")

        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        for i in range(0, len(REPLY), 4):  # 每 4 个字符推一块，模拟流式
            chunk = {"choices": [{"delta": {"content": REPLY[i:i + 4]}}]}
            self.wfile.write(("data: %s\n\n" % json.dumps(chunk, ensure_ascii=False)).encode("utf-8"))
            self.wfile.flush()
            time.sleep(0.03)
        self.wfile.write(b"data: [DONE]\n\n")
        self.wfile.flush()
        print("[服务端日志] 收到请求 model=%s, auth=%s" % (model, auth))

    def log_message(self, *args):
        pass  # 关闭默认访问日志


def client(base_url):
    payload = {
        "model": "qwen2:7b",
        "messages": [
            {"role": "system", "content": "你是一个乐于助人的助手。"},
            {"role": "user", "content": "介绍一下你自己"},
        ],
        "temperature": 0.7,
        "top_p": 0.9,
        "max_tokens": 4096,
        "stream": True,
    }
    req = urllib.request.Request(
        base_url + "/v1/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json",
                 "Authorization": "Bearer ollama"},  # 本地部署，key 随便写
    )
    print("[客户端] 请求 %s，model=%s，开始接收流式增量：" % (base_url, payload["model"]))
    answer = ""
    with urllib.request.urlopen(req) as resp:
        for raw in resp:
            line = raw.decode("utf-8").strip()
            if not line.startswith("data: "):
                continue
            data = line[len("data: "):]
            if data == "[DONE]":
                break
            delta = json.loads(data)["choices"][0]["delta"].get("content", "")
            answer += delta
            print(delta, end="", flush=True)  # 逐块打印 = 流式效果
    print()
    print("[客户端] 完整回答：%s" % answer)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 0), CompatHandler)
    port = server.server_address[1]  # 端口 0 = 自动分配空闲端口
    threading.Thread(target=server.serve_forever, daemon=True).start()
    time.sleep(0.3)
    client("http://127.0.0.1:%d" % port)
    server.shutdown()

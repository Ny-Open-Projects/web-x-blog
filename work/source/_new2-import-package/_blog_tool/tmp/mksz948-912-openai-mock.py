# -*- coding: utf-8 -*-
# OpenAI-compatible mock for lesson 9-12 (explicitly a mock, NOT a real LLM).
# The model "writes" a markdown travel guide and sends it via sendMailMessage
# with contentType=1 (markdown -> converted to HTML by flexmark on the server).
import sys, io, json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

PORT = 26093

MARKDOWN = u"""## 无锡一日游攻略
**上午**：游览鼋头渚风景区，欣赏太湖风光。
**中午**：品尝无锡小笼包与酱排骨。
- 下午：南长街历史街区漫步
- 傍晚：清名桥古运河夜景
祝你玩得愉快！"""

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def read_body(self):
        te = (self.headers.get('Transfer-Encoding') or '').lower()
        if 'chunked' in te:
            body = b''
            while True:
                size_line = self.rfile.readline().strip()
                size = int(size_line.split(b';')[0], 16)
                if size == 0:
                    self.rfile.readline()
                    break
                body += self.rfile.read(size)
                self.rfile.readline()
            return body.decode('utf-8')
        length = int(self.headers.get('Content-Length') or 0)
        return self.rfile.read(length).decode('utf-8') if length > 0 else ''

    def send_json(self, status, obj):
        payload = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)
        self.wfile.flush()

    def do_POST(self):
        body = self.read_body()
        try:
            req = json.loads(body) if body else {}
        except Exception as e:
            print("MOCK bad json:", e, flush=True)
            self.send_json(400, {"error": "bad json"})
            return
        model = req.get('model', 'mock-model')
        messages = req.get('messages', [])
        tools = req.get('tools') or []

        tool_results = [m.get('content') for m in messages if m.get('role') == 'tool']
        print("MOCK got:", self.path, "| tools:", len(tools), "| toolResults:", len(tool_results), flush=True)

        if not tool_results:
            print("MOCK tool names:", [t.get('function', {}).get('name') for t in tools], flush=True)
            pick = next((t for t in tools if 'sendmailmessage' in t.get('function', {}).get('name', '').lower()), tools[0])
            fname = pick['function']['name']
            args = json.dumps({"emailRequest": {
                "email": "receiver@example.com",
                "subject": u"无锡一日游旅游攻略",
                "message": MARKDOWN,
                "contentType": 1
            }}, ensure_ascii=False)
            finish = "tool_calls"
            msg = {"role": "assistant", "content": None,
                   "tool_calls": [{"id": "call_1", "type": "function",
                                   "function": {"name": fname, "arguments": args}}]}
        else:
            content = u"已完成：无锡一日游攻略（Markdown 渲染为 HTML 后）已发送至 receiver@example.com。"
            finish = "stop"
            msg = {"role": "assistant", "content": content}

        resp = {
            "id": "chatcmpl-mock", "object": "chat.completion", "created": 1700000000, "model": model,
            "choices": [{"index": 0, "message": msg, "finish_reason": finish}],
            "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
        }
        self.send_json(200, resp)
        print("MOCK replied finish_reason:", finish, flush=True)

    def log_message(self, *a):
        pass

if __name__ == '__main__':
    print("openai mock (markdown guide) on port", PORT, flush=True)
    ThreadingHTTPServer(('0.0.0.0', PORT), Handler).serve_forever()

# -*- coding: utf-8 -*-
# OpenAI-compatible mock for lesson 9-14 (explicitly a mock, NOT a real LLM).
# The model "decides" contentType from user intent (scripted here):
#   CSS/HTML intent -> write file then email the HTML with contentType=2
#   Markdown intent -> email the markdown with contentType=1
import sys, io, json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

PORT = 26093

HTML_GUIDE = (u"<!DOCTYPE html><html><head><style>body{font-family:sans-serif;background:#f5f7fa}"
              u"h1{color:#1f6feb}.card{background:#fff;border-radius:8px;padding:16px;margin:8px}"
              u"</style></head><body><h1>北京两日游攻略</h1>"
              u"<div class='card'><p>Day 1：故宫、景山公园</p><p>Day 2：颐和园、圆明园</p></div></body></html>")

MD_GUIDE = (u"## 无锡三日游攻略\n**Day 1**：鼋头渚 + 太湖仙岛。\n"
            u"**Day 2**：灵山大佛 + 南长街。\n**Day 3**：惠山古镇 + 清名桥夜游。")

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
        last_user = next((m.get('content', '') for m in reversed(messages) if m.get('role') == 'user'), '')
        html_intent = ('CSS' in last_user.upper()) and ('MARKDOWN' not in last_user.upper())
        print("MOCK got:", self.path, "| tools:", len(tools), "| toolResults:", len(tool_results),
              "| htmlIntent:", html_intent, flush=True)

        finish = "stop"
        msg = {"role": "assistant", "content": ""}

        if not tool_results:
            print("MOCK tool names:", [t.get('function', {}).get('name') for t in tools], flush=True)
            if html_intent:
                pick = next((t for t in tools if 'write_text_file' in t.get('function', {}).get('name', '').lower()), tools[0])
                args = json.dumps({"path": "/workspace/guide.html", "content": HTML_GUIDE}, ensure_ascii=False)
                finish = "tool_calls"
                msg = {"role": "assistant", "content": None,
                       "tool_calls": [{"id": "call_1", "type": "function",
                                       "function": {"name": pick['function']['name'], "arguments": args}}]}
                print("MOCK step1 -> write_text_file (html guide)", flush=True)
            else:
                pick = next((t for t in tools if 'sendmailmessage' in t.get('function', {}).get('name', '').lower()), tools[0])
                args = json.dumps({"emailRequest": {
                    "email": "sender@163-demo.com",
                    "subject": u"无锡三日游攻略（Markdown 版）",
                    "message": MD_GUIDE,
                    "contentType": 1
                }}, ensure_ascii=False)
                finish = "tool_calls"
                msg = {"role": "assistant", "content": None,
                       "tool_calls": [{"id": "call_1", "type": "function",
                                       "function": {"name": pick['function']['name'], "arguments": args}}]}
                print("MOCK step1 -> sendMailMessage contentType=1", flush=True)
        elif len(tool_results) == 1 and html_intent:
            pick = next((t for t in tools if 'sendmailmessage' in t.get('function', {}).get('name', '').lower()), tools[0])
            args = json.dumps({"emailRequest": {
                "email": "receiver@example.com",
                "subject": u"北京两日游攻略（HTML 海报版）",
                "message": HTML_GUIDE,
                "contentType": 2
            }}, ensure_ascii=False)
            finish = "tool_calls"
            msg = {"role": "assistant", "content": None,
                   "tool_calls": [{"id": "call_2", "type": "function",
                                   "function": {"name": pick['function']['name'], "arguments": args}}]}
            print("MOCK step2 -> sendMailMessage contentType=2", flush=True)
        else:
            msg["content"] = (u"已完成：内容已按你指定的格式处理并发送。"
                              if html_intent else
                              u"已完成：无锡三日游攻略（Markdown 版）已发送到你的邮箱。")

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
    print("openai mock (content-type orchestration) on port", PORT, flush=True)
    ThreadingHTTPServer(('0.0.0.0', PORT), Handler).serve_forever()

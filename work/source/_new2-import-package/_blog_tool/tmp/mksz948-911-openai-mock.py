# -*- coding: utf-8 -*-
# OpenAI-compatible mock for lesson 9-11 (explicitly a mock, NOT a real LLM).
# Two-step orchestration: 1) call the zone-time tool, 2) call sendMailMessage with
# an EmailRequest whose message embeds the time answer; then finish.
import sys, io, json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

PORT = 26093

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

        if len(tool_results) == 0:
            print("MOCK tool names:", [t.get('function', {}).get('name') for t in tools], flush=True)
            pick = next((t for t in tools if 'getcurrenttimebyzoneid' in t.get('function', {}).get('name', '').lower()), None)
            if pick is None:
                pick = tools[0]
            fname = pick['function']['name']
            args = json.dumps({"cityName": "London", "zoneId": "Europe/London"}, ensure_ascii=False)
            finish = "tool_calls"
            msg = {"role": "assistant", "content": None,
                   "tool_calls": [{"id": "call_1", "type": "function",
                                   "function": {"name": fname, "arguments": args}}]}
            print("MOCK step1 -> call time tool", flush=True)
        elif len(tool_results) == 1:
            time_text = tool_results[0]
            pick = next((t for t in tools if 'sendmailmessage' in t.get('function', {}).get('name', '').lower()), None)
            fname = pick['function']['name']
            args = json.dumps({"emailRequest": {
                "email": "receiver@example.com",
                "subject": "London current time",
                "message": time_text,
                "contentType": 1
            }}, ensure_ascii=False)
            finish = "tool_calls"
            msg = {"role": "assistant", "content": None,
                   "tool_calls": [{"id": "call_2", "type": "function",
                                   "function": {"name": fname, "arguments": args}}]}
            print("MOCK step2 -> call sendMailMessage", flush=True)
        else:
            content = "已完成：伦敦当前时间已通过邮件发送至 receiver@example.com，主题为 London current time。"
            finish = "stop"
            msg = {"role": "assistant", "content": content}
            print("MOCK step3 -> final answer", flush=True)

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
    print("openai mock (mail orchestration) on port", PORT, flush=True)
    ThreadingHTTPServer(('0.0.0.0', PORT), Handler).serve_forever()

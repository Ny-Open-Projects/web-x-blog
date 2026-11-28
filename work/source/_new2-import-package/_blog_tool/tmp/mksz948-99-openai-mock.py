# -*- coding: utf-8 -*-
# OpenAI-compatible mock for lesson 9-9 (explicitly a mock, NOT a real LLM).
# Mimics the real model's "automatic orchestration": reads the user's question,
# decides the city, fills cityName + zoneId (common-sense mapping scripted here),
# and quotes the tool result in the final answer.
import sys, io, json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

PORT = 26093

CITY_MAP = [
    (u"伦敦", "London", "Europe/London"),
    (u"洛杉矶", "Los Angeles", "America/Los_Angeles"),
    (u"北京", "Beijing", "Asia/Shanghai"),
]

def decide(question):
    for kw, city, zone in CITY_MAP:
        if kw in question or kw.encode('utf-8').decode('utf-8') in question.lower() or kw.lower() in question.lower():
            return city, zone
    return "London", "Europe/London"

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

        has_tool_result = any(m.get('role') == 'tool' for m in messages)
        last_user = next((m.get('content', '') for m in reversed(messages) if m.get('role') == 'user'), '')
        print("MOCK got:", self.path, "| tools:", len(tools), "| hasToolResult:", has_tool_result, "| question:", last_user, flush=True)

        if has_tool_result:
            tool_text = next((m.get('content') for m in messages if m.get('role') == 'tool'), '')
            content = "根据 MCP 工具返回：%s" % tool_text
            finish = "stop"
            msg = {"role": "assistant", "content": content}
        elif tools:
            print("MOCK tool names:", [t.get('function', {}).get('name') for t in tools], flush=True)
            pick = next((t for t in tools if 'zoneid' in t.get('function', {}).get('name', '').lower()), None)
            if pick is None:
                pick = next((t for t in tools if 'time' in t.get('function', {}).get('name', '').lower()), tools[0])
            fname = pick['function']['name']
            city, zone = decide(last_user)
            args = json.dumps({"cityName": city, "zoneId": zone}, ensure_ascii=False)
            print("MOCK orchestrates -> cityName:", city, "| zoneId:", zone, flush=True)
            finish = "tool_calls"
            msg = {"role": "assistant", "content": None,
                   "tool_calls": [{"id": "call_1", "type": "function",
                                   "function": {"name": fname, "arguments": args}}]}
        else:
            print("MOCK request has NO tools", flush=True)
            finish = "stop"
            msg = {"role": "assistant", "content": "本轮请求未携带任何工具定义。"}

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
    print("openai mock (orchestration) on port", PORT, flush=True)
    ThreadingHTTPServer(('0.0.0.0', PORT), Handler).serve_forever()

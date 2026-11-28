# -*- coding: utf-8 -*-
# OpenAI-compatible mock for lesson 9-13 (explicitly a mock, NOT a real LLM).
# Memory probe at the wire level: reports the message history it receives each turn.
# Scenario: turn1 -> write a travel guide; turn2 -> "send your last reply to my email"
#   with memory  : sees history, chains getMyEmailAddress -> sendMailMessage
#   without      : no history, refuses to send
import sys, io, json, re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

PORT = 26093

GUIDE = u"""## 无锡三日游攻略
**Day 1**：鼋头渚 + 太湖仙岛。
**Day 2**：灵山大佛 + 南长街。
**Day 3**：惠山古镇 + 清名桥夜游。"""

EMAIL_RE = re.compile(r'[\w.+-]+@[\w.-]+')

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

        roles = [m.get('role') for m in messages]
        tool_results = [m.get('content') for m in messages if m.get('role') == 'tool']
        assistants = [m.get('content') for m in messages if m.get('role') == 'assistant' and m.get('content')]
        users = [m.get('content') for m in messages if m.get('role') == 'user']
        last_user = users[-1] if users else ''
        print("MOCK got:", self.path, "| roles:", roles, flush=True)
        print("MOCK tools:", len(tools), "| toolResults:", len(tool_results), "| assistants:", len(assistants), flush=True)

        finish = "stop"
        msg = {"role": "assistant", "content": ""}

        if tool_results:
            if len(tool_results) == 1:
                # first tool result = my email address -> send the remembered guide
                addr_m = EMAIL_RE.search(tool_results[0] or '')
                address = addr_m.group(0) if addr_m else 'unknown@example.com'
                guide = assistants[0] if assistants else u"（无历史回复）"
                print("MOCK step2 -> sendMailMessage to", address, "| body from memory:", guide[:30], flush=True)
                pick = next((t for t in tools if 'sendmailmessage' in t.get('function', {}).get('name', '').lower()), tools[0])
                args = json.dumps({"emailRequest": {
                    "email": address,
                    "subject": u"无锡三日游攻略",
                    "message": guide,
                    "contentType": 1
                }}, ensure_ascii=False)
                finish = "tool_calls"
                msg = {"role": "assistant", "content": None,
                       "tool_calls": [{"id": "call_2", "type": "function",
                                       "function": {"name": pick['function']['name'], "arguments": args}}]}
            else:
                msg["content"] = u"已完成：无锡三日游攻略已发送到你的邮箱。"
                finish = "stop"
        elif assistants:
            # memory present: previous turn exists in the messages array
            if u'邮箱' in last_user or u'发送' in last_user:
                print("MOCK memory detected -> call getMyEmailAddress", flush=True)
                pick = next((t for t in tools if 'getmyemailaddress' in t.get('function', {}).get('name', '').lower()), tools[0])
                finish = "tool_calls"
                msg = {"role": "assistant", "content": None,
                       "tool_calls": [{"id": "call_1", "type": "function",
                                       "function": {"name": pick['function']['name'], "arguments": "{}"}}]}
            else:
                msg["content"] = u"你刚才问的是：%s；我当时的回答是：%s" % (users[0], assistants[0])
        else:
            # no history at all
            if u'邮箱' in last_user or u'发送' in last_user:
                print("MOCK no history -> refuse to send", flush=True)
                msg["content"] = u"本轮对话没有任何历史消息，我不知道你刚才的回复是什么，无法发送。"
            else:
                msg["content"] = GUIDE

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
    print("openai mock (memory probe) on port", PORT, flush=True)
    ThreadingHTTPServer(('0.0.0.0', PORT), Handler).serve_forever()

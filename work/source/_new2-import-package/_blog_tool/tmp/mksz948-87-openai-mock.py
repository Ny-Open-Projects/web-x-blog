# -*- coding: utf-8 -*-
# Mock OpenAI-compatible streaming chat completions endpoint for verification (explicitly a mock, NOT a real LLM)
import sys, io, json, time
from http.server import BaseHTTPRequestHandler, HTTPServer

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

PORT = 26093

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(length).decode('utf-8')
        print("MOCK-OPENAI got:", self.path, "bodyLen:", length, flush=True)

        try:
            req = json.loads(body)
            model = req.get('model', 'mock-model')
            stream = bool(req.get('stream', False))
            messages = req.get('messages', [])
            user_msg = ''
            for m in messages:
                if m.get('role') == 'user':
                    user_msg = m.get('content', '')
                    break
        except Exception as e:
            print("MOCK-OPENAI parse error:", e, flush=True)
            user_msg = ''
            model = 'mock-model'
            stream = False

        context_count = user_msg.count('<context>')
        src_first = ''
        idx = user_msg.find('[来源]')
        if idx >= 0:
            src_first = user_msg[idx + 4: user_msg.find('\n', idx)].strip()

        q_start = user_msg.find('【问题】')
        question = ''
        if q_start >= 0:
            q_end = user_msg.find('【输出】', q_start)
            question = user_msg[q_start + len('【问题】'):q_end].strip()

        print("MOCK-OPENAI contextCount:", context_count, "firstSource:", src_first, "question:", question, flush=True)

        chunks = [
            "根据互联网搜索结果综合回答：",
            "关于“%s”，" % (question if question else '该问题'),
            "本次检索共命中 %d 条上下文，首条来源为 %s。" % (context_count, src_first if src_first else '（无）'),
            "综合摘要：风间影月是互联网技术领域的资深从业者、Java 后端讲师，主讲 SpringAI、RAG 与 MCP 实战课程，并维护开源项目 FJYY-Admin，在抖音等平台发布教学短视频。",
        ]

        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
        self.send_header('Cache-Control', 'no-cache')
        self.end_headers()

        if stream:
            for i, c in enumerate(chunks):
                data = {
                    "id": "chatcmpl-mock-1",
                    "object": "chat.completion.chunk",
                    "created": 1700000000,
                    "model": model,
                    "choices": [
                        {"index": 0, "delta": {"content": c}, "finish_reason": None}
                    ]
                }
                self.wfile.write(("data: " + json.dumps(data, ensure_ascii=False) + "\n\n").encode('utf-8'))
                self.wfile.flush()
                time.sleep(0.2)
            done = {"id": "chatcmpl-mock-1", "object": "chat.completion.chunk", "created": 1700000000, "model": model,
                    "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]}
            self.wfile.write(("data: " + json.dumps(done, ensure_ascii=False) + "\n\n").encode('utf-8'))
            self.wfile.write(b"data: [DONE]\n\n")
            self.wfile.flush()
        else:
            resp = {
                "id": "chatcmpl-mock-1", "object": "chat.completion", "created": 1700000000, "model": model,
                "choices": [{"index": 0, "message": {"role": "assistant", "content": "".join(chunks)}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
            }
            self.wfile.write(json.dumps(resp, ensure_ascii=False).encode('utf-8'))
            self.wfile.flush()

    def log_message(self, *a):
        pass

if __name__ == '__main__':
    print("mock openai-compatible server on port", PORT, flush=True)
    HTTPServer(('127.0.0.1', PORT), Handler).serve_forever()

# -*- coding: utf-8 -*-
# Tool-aware OpenAI-compatible mock for lesson 9-7 (explicitly a mock, NOT a real LLM).
# - request WITHOUT tools  -> plain text answer (models cannot call tools)
# - request WITH tools     -> emits a tool_call for the first tool whose name contains "write"
# - after tool result      -> final answer quoting the tool output
# HTTP details that matter for the JDK HttpClient:
#   * protocol_version HTTP/1.1 (keep-alive, no premature close)
#   * Content-Length always counted in BYTES
#   * request body read supports both Content-Length and chunked transfer encoding
import sys, io, json, time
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
            print("MOCK-OPENAI bad json:", e, flush=True)
            self.send_json(400, {"error": "bad json"})
            return
        model = req.get('model', 'mock-model')
        stream = bool(req.get('stream', False))
        messages = req.get('messages', [])
        tools = req.get('tools') or []

        has_tool_result = any(m.get('role') == 'tool' for m in messages)
        print("MOCK-OPENAI got:", self.path, "| tools:", len(tools), "| hasToolResult:", has_tool_result, flush=True)

        if has_tool_result:
            tool_text = next((m.get('content') for m in messages if m.get('role') == 'tool'), '')
            content = "已完成：通过 MCP 工具 write_text_file 成功写入文件。工具返回：%s" % tool_text
            finish = "stop"
            msg = {"role": "assistant", "content": content}
        elif tools:
            print("MOCK-OPENAI tool names:", [t.get('function', {}).get('name') for t in tools], flush=True)
            pick = next((t for t in tools if 'write' in t.get('function', {}).get('name', '')), None)
            if pick is None:
                pick = tools[0]
            fname = pick['function']['name']
            args = json.dumps({"path": "/workspace/mcp-demo.txt",
                               "content": "hello from spring ai mcp client"}, ensure_ascii=False)
            finish = "tool_calls"
            msg = {"role": "assistant", "content": None,
                   "tool_calls": [{"id": "call_1", "type": "function",
                                   "function": {"name": fname, "arguments": args}}]}
        else:
            print("MOCK-OPENAI request has NO tools - model cannot call MCP tools", flush=True)
            content = ("本轮请求未携带任何工具定义，我无法调用 MCP 工具。"
                       "如需在目录下创建文件，建议你在服务器上手动执行创建命令。")
            finish = "stop"
            msg = {"role": "assistant", "content": content}

        if stream:
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
            self.send_header('Cache-Control', 'no-cache')
            self.end_headers()
            if finish == "tool_calls":
                chunk = {"id": "chatcmpl-mock", "object": "chat.completion.chunk", "created": 1700000000,
                         "model": model, "choices": [{"index": 0, "delta": {"role": "assistant", "tool_calls": msg["tool_calls"]}, "finish_reason": None}]}
                self.wfile.write(("data: " + json.dumps(chunk, ensure_ascii=False) + "\n\n").encode('utf-8'))
                stop = {"id": "chatcmpl-mock", "object": "chat.completion.chunk", "created": 1700000000,
                        "model": model, "choices": [{"index": 0, "delta": {}, "finish_reason": "tool_calls"}]}
            else:
                chunk = {"id": "chatcmpl-mock", "object": "chat.completion.chunk", "created": 1700000000,
                         "model": model, "choices": [{"index": 0, "delta": {"role": "assistant", "content": msg["content"]}, "finish_reason": None}]}
                self.wfile.write(("data: " + json.dumps(chunk, ensure_ascii=False) + "\n\n").encode('utf-8'))
                stop = {"id": "chatcmpl-mock", "object": "chat.completion.chunk", "created": 1700000000,
                        "model": model, "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]}
            self.wfile.write(("data: " + json.dumps(stop, ensure_ascii=False) + "\n\n").encode('utf-8'))
            self.wfile.write(b"data: [DONE]\n\n")
            self.wfile.flush()
        else:
            resp = {
                "id": "chatcmpl-mock", "object": "chat.completion", "created": 1700000000, "model": model,
                "choices": [{"index": 0, "message": msg, "finish_reason": finish}],
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
            }
            self.send_json(200, resp)
        print("MOCK-OPENAI replied finish_reason:", finish, flush=True)

    def log_message(self, *a):
        pass

if __name__ == '__main__':
    print("tool-aware openai mock on port", PORT, flush=True)
    ThreadingHTTPServer(('0.0.0.0', PORT), Handler).serve_forever()

# -*- coding: utf-8 -*-
# Minimal MCP SSE-transport server for lesson 9-7 verification (self-implemented, explicitly labeled).
# Variant of the 9-3 server: emits an ABSOLUTE endpoint URL (derived from the Host header),
# so remote clients (e.g. Spring AI MCP client running in a container) can POST unambiguously.
import sys, io, json, time, uuid, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

PORT = 26095
SESSIONS = {}

SERVER_INFO = {"name": "mksz948-time-server", "version": "1.0.0"}
TOOLS = [
    {"name": "get_current_time", "description": "Get the server's current date and time",
     "inputSchema": {"type": "object", "properties": {}, "required": []}},
    {"name": "add_numbers", "description": "Add two numbers",
     "inputSchema": {"type": "object", "properties": {
         "a": {"type": "number"}, "b": {"type": "number"}}, "required": ["a", "b"]}}
]

def sse_write(sess, event, data):
    payload = ("event: %s\ndata: %s\n\n" % (event, data)).encode('utf-8')
    with sess['lock']:
        sess['wfile'].write(payload)
        sess['wfile'].flush()

def handle_rpc(msg):
    method = msg.get('method', '')
    if method.startswith('notifications/'):
        return None
    rid = msg.get('id')
    if method == 'initialize':
        return {"jsonrpc": "2.0", "id": rid, "result": {
            "protocolVersion": "2024-11-05",
            "capabilities": {"tools": {}},
            "serverInfo": SERVER_INFO}}
    if method == 'tools/list':
        return {"jsonrpc": "2.0", "id": rid, "result": {"tools": TOOLS}}
    if method == 'tools/call':
        name = msg['params'].get('name')
        args = msg['params'].get('arguments', {})
        if name == 'get_current_time':
            text = time.strftime('%Y-%m-%d %H:%M:%S')
        elif name == 'add_numbers':
            text = str(float(args.get('a', 0)) + float(args.get('b', 0)))
        else:
            text = 'unknown tool: ' + str(name)
        return {"jsonrpc": "2.0", "id": rid, "result": {
            "content": [{"type": "text", "text": text}], "isError": False}}
    return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32601, "message": "method not found: " + method}}

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/sse':
            sid = uuid.uuid4().hex
            sess = {'wfile': self.wfile, 'lock': threading.Lock(), 'alive': True}
            SESSIONS[sid] = sess
            print("SSE client connected, sessionId:", sid, flush=True)
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.send_header('Cache-Control', 'no-cache')
            self.end_headers()
            host = self.headers.get('Host', '127.0.0.1:%d' % PORT)
            endpoint = 'http://' + host + '/messages?sessionId=' + sid
            sse_write(sess, 'endpoint', endpoint)
            while sess['alive']:
                time.sleep(0.2)
        else:
            self.send_response(404)
            self.send_header('Content-Length', '0')
            self.end_headers()

    def do_POST(self):
        if self.path.startswith('/messages'):
            qs = parse_qs(urlparse(self.path).query)
            sid = qs.get('sessionId', [''])[0]
            sess = SESSIONS.get(sid)
            length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(length).decode('utf-8')
            if sess is None:
                self.send_response(404)
                self.send_header('Content-Length', '0')
                self.end_headers()
                return
            try:
                msg = json.loads(body)
            except Exception:
                msg = {}
            resp = handle_rpc(msg)
            if resp is not None:
                print("SSE RPC:", msg.get('method'), "->", str(resp.get('result', resp.get('error', {})))[:120], flush=True)
                sse_write(sess, 'message', json.dumps(resp, ensure_ascii=False))
            self.send_response(202)
            self.send_header('Content-Length', '0')
            self.end_headers()
        else:
            self.send_response(404)
            self.send_header('Content-Length', '0')
            self.end_headers()

    def log_message(self, *a):
        pass

if __name__ == '__main__':
    print("MCP SSE server (absolute endpoint variant) on port", PORT, flush=True)
    ThreadingHTTPServer(('0.0.0.0', PORT), Handler).serve_forever()

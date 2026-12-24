# -*- coding: utf-8 -*-
# Mock SearXNG JSON endpoint for lesson 8-5 verification (explicitly a mock, NOT a real engine)
import sys, io, json
from http.server import BaseHTTPRequestHandler, HTTPServer

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

RESPONSE_FILE = "D:/ai/video2text/_blog_tool/tmp/mksz948-85-search/mock/searxng_response.json"
PORT = 26088

with open(RESPONSE_FILE, 'r', encoding='utf-8') as fh:
    payload = fh.read().encode('utf-8')

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        print("MOCK got:", self.path, flush=True)
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)
    def log_message(self, *a):
        pass

if __name__ == '__main__':
    print("mock searxng on port", PORT, flush=True)
    HTTPServer(('127.0.0.1', PORT), Handler).serve_forever()

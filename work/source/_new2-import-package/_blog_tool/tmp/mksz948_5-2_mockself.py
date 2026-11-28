# -*- coding: utf-8 -*-
"""Standalone check: call the mock's streaming endpoint directly and read raw."""
import sys, io, os, json, time, http.client
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_2_mock import start_mock

start_mock(28892)
time.sleep(0.5)
body = json.dumps({
    "messages": [{"role": "system", "content": "sys"},
                 {"role": "user", "content": "hi"}],
    "model": "deepseek-chat",
    "stream": True,
}).encode("utf-8")
conn = http.client.HTTPConnection("127.0.0.1", 28892, timeout=15)
conn.request("POST", "/v1/chat/completions", body=body,
             headers={"Content-Type": "application/json",
                      "Content-Length": str(len(body))})
resp = conn.getresponse()
print("status", resp.status, resp.getheader("Content-Type"))
t0 = time.time()
while True:
    chunk = resp.read1(1024)
    if not chunk:
        print("EOF at +%.2fs" % (time.time() - t0))
        break
    print("+%.2fs %r" % (time.time() - t0, chunk[:120]))
conn.close()

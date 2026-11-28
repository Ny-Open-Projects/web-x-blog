# -*- coding: utf-8 -*-
"""Raw socket capture of mock SSE tail bytes."""
import sys, io, os, json, time, socket
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_2_mock import start_mock

start_mock(28893)
time.sleep(0.5)
body = json.dumps({
    "messages": [{"role": "user", "content": "hi"}],
    "model": "deepseek-chat",
    "stream": True,
}).encode("utf-8")
req = ("POST /v1/chat/completions HTTP/1.1\r\nHost: x\r\n"
       "Content-Type: application/json\r\nContent-Length: %d\r\n\r\n" % len(body))
s = socket.create_connection(("127.0.0.1", 28893), timeout=15)
s.sendall(req.encode() + body)
s.settimeout(10)
buf = b""
t0 = time.time()
try:
    while True:
        d = s.recv(4096)
        if not d:
            print("closed at +%.2fs" % (time.time() - t0))
            break
        buf += d
except socket.timeout:
    print("timeout at +%.2fs" % (time.time() - t0))
print("---- tail 400 bytes ----")
print(repr(buf[-400:]))
s.close()

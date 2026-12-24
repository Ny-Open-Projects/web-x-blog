# -*- coding: utf-8 -*-
"""Diagnose 5-2 streaming: start app, hit stream endpoint, dump container logs."""
import subprocess, sys, io, time, os, urllib.parse, http.client

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_2_mock import start_mock

APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948_5-2_app"
RUN = "mksz948_boot_52"
HOST_PORT = "27071"
MOCK_PORT = 28891


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


sh(["docker", "rm", "-f", RUN], check=False)
start_mock(MOCK_PORT)
sh(["docker", "run", "-d", "--name", RUN,
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app.jar:ro",
    "-p", HOST_PORT + ":7070",
    "-e", "AI_API_KEY=sk-test-mock",
    "-e", "AI_BASE_URL=http://host.docker.internal:28891",
    "eclipse-temurin:21", "java", "-jar", "/app.jar"])
time.sleep(8)

import time as _t
t0 = _t.time()
q = urllib.parse.quote("你是谁")
conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=30)
conn.request("GET", "/hello/chat/stream/sse?message=" + q)
resp = conn.getresponse()
print("[stream] HTTP", resp.status, resp.getheaders())
print("[stream] +%.2fs headers arrived" % (_t.time() - t0))
try:
    while True:
        chunk = resp.read(256)
        if not chunk:
            print("[stream] EOF at +%.2fs" % (_t.time() - t0))
            break
        print("[stream] +%.2fs recv:" % (_t.time() - t0), chunk.decode("utf-8", "replace"))
except Exception as e:
    print("[stream] EXC:", type(e).__name__, e)
conn.close()

logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")[-4000:]
print("---- docker logs tail ----")
print(logs)
sh(["docker", "rm", "-f", RUN], check=False)

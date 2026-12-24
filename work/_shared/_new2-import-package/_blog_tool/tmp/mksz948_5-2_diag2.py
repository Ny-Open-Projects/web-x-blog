# -*- coding: utf-8 -*-
"""Run app container with explicit host LAN IP as AI_BASE_URL, test SSE timing."""
import subprocess, sys, io, time, os, urllib.parse, http.client

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

HOST_IP = sys.argv[1]
APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948_5-2_app"
RUN = "mksz948_boot_52b"
HOST_PORT = "27072"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-2000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-2000:])
        sys.exit(1)
    return p


sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "run", "-d", "--name", RUN,
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app.jar:ro",
    "-p", HOST_PORT + ":7070",
    "-e", "AI_API_KEY=sk-test-mock",
    "-e", "AI_BASE_URL=http://" + HOST_IP + ":28891",
    "eclipse-temurin:21", "java", "-jar", "/app.jar"])
time.sleep(9)

import urllib.request
q = urllib.parse.quote("你是谁")
base = "http://127.0.0.1:" + HOST_PORT
try:
    r = urllib.request.urlopen(base + "/hello/chat?message=" + q, timeout=30)
    print("[sync via host-ip] HTTP", r.status, "| body:", r.read().decode("utf-8"))
except Exception as e:
    print("[sync via host-ip] EXC:", e)

conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=40)
t0 = time.time()
conn.request("GET", "/hello/chat/stream/sse?message=" + q)
resp = conn.getresponse()
print("[sse via host-ip] HTTP", resp.status, resp.getheader("Content-Type"))
try:
    while True:
        chunk = resp.read(256)
        if not chunk:
            print("[sse] EOF at +%.2fs" % (time.time() - t0))
            break
        print("[sse] +%.2fs recv %d bytes" % (time.time() - t0, len(chunk)))
except Exception as e:
    print("[sse] EXC:", type(e).__name__, e)
conn.close()
sh(["docker", "rm", "-f", RUN], check=False)
print("teardown done")

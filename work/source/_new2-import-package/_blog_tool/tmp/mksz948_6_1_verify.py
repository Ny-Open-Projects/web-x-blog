# -*- coding: utf-8 -*-
"""Lesson 6-1 e2e demo: capture the raw SSE wire format from a real
Spring MVC endpoint (Flux<String> + produces=text/event-stream).
Shows: 200 status, content-type, chunked transfer, data: prefix,
incremental arrival with timestamps."""
import subprocess, sys, io, time, os, http.client

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_5_mock import start_mock, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
STAGE = TMP + "/mksz948_5-5_env"
JAR = TMP + "/mksz948_5-3_app/target/mcp-client-1.0-SNAPSHOT.jar"
RUN = "mksz948_boot_61"
MOCK_PORT = 28897
HOST_PORT = "27077"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


srv = start_mock(MOCK_PORT)
os.makedirs(STAGE, exist_ok=True)
with open(STAGE + "/.env", "w", encoding="utf-8") as f:
    f.write("OPENAI_API_KEY=sk-test-mock\n"
            "OPENAI_BASE_URL=http://host.docker.internal:%d\n"
            "OPENAI_MODEL=deepseek-chat\n" % MOCK_PORT)

sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "run", "-d", "--name", RUN,
    "-v", STAGE + ":/app/envdir",
    "-v", JAR + ":/app/app.jar:ro",
    "-w", "/app/envdir",
    "-p", HOST_PORT + ":7070",
    "eclipse-temurin:21", "java", "-jar", "/app/app.jar"])

deadline = time.time() + 120
ready = False
while time.time() < deadline:
    logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
    if "Tomcat started on port" in logs:
        ready = True
        break
    time.sleep(2)
if not ready:
    print("APP NOT READY")
    sys.exit(1)
time.sleep(2)
print("app ready, mock up on", MOCK_PORT)

# raw SSE capture
conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=120)
conn.request("GET", "/hello/chat/stream/sse?message=hello")
resp = conn.getresponse()
print("[SSE] HTTP", resp.status)
print("[SSE] Content-Type:", resp.getheader("Content-Type"))
print("[SSE] Transfer-Encoding:", resp.getheader("Transfer-Encoding"))
t0 = time.time()
wire = b""
while True:
    chunk = resp.read(128)
    if not chunk:
        break
    wire += chunk
    txt = chunk.decode("utf-8", "replace").replace("\n", "\\n").replace("\r", "\\r")
    print("[SSE] +%.2fs recv %2d bytes: %s" % (time.time() - t0, len(chunk), txt))
conn.close()
print("[SSE] full wire (%d bytes):" % len(wire))
print(repr(wire.decode("utf-8", "replace")))
print("[SSE] mock saw stream:", LAST_REQ.get("stream"), "model:", LAST_REQ.get("model"))

sh(["docker", "rm", "-f", RUN], check=False)
print("ALL DONE")

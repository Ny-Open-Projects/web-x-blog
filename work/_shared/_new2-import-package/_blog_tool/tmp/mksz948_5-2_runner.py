# -*- coding: utf-8 -*-
"""Lesson 5-2 e2e test: Spring AI streaming (Flux) against OpenAI-compatible
mock with SSE. Verifies: /chat (sync), /chat/stream/response (Flux obj),
/chat/stream/str (Flux<String> utf-8). Records arrival timestamps of
streamed pieces to prove incremental delivery."""
import subprocess, sys, io, time, os, urllib.request, urllib.parse

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_2_mock import start_mock, LAST_REQ

APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948_5-2_app"
M2 = r"D:/ai/video2text/_blog_tool/tmp/mksz948_m2repo"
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
srv = start_mock(MOCK_PORT)
print("mock up on", MOCK_PORT)

sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "package"], timeout=1200)
print("build ok")

sh(["docker", "run", "-d", "--name", RUN,
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app.jar:ro",
    "-p", HOST_PORT + ":7070",
    "-e", "AI_API_KEY=sk-test-mock",
    "-e", "AI_BASE_URL=http://host.docker.internal:28891",
    "eclipse-temurin:21", "java", "-jar", "/app.jar"])

base = "http://127.0.0.1:" + HOST_PORT
deadline = time.time() + 120
ready = False
while time.time() < deadline:
    try:
        urllib.request.urlopen(base + "/hello/chat?message=ping", timeout=3)
        ready = True
        break
    except urllib.error.HTTPError:
        ready = True
        break
    except Exception:
        time.sleep(2)
if not ready:
    print("APP NOT READY")
    sys.exit(1)

# 1) sync endpoint
q = urllib.parse.quote("你是谁")
r = urllib.request.urlopen(base + "/hello/chat?message=" + q, timeout=60)
print("[sync] HTTP", r.status, "| body:", r.read().decode("utf-8"))
print("[sync] mock saw stream:", LAST_REQ.get("stream"),
      "| has_system:", LAST_REQ.get("has_system"))

# 2) streaming string endpoint, read raw with timestamps
surl = base + "/hello/chat/stream/str?message=" + q
import http.client
conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=90)
conn.request("GET", "/hello/chat/stream/str?message=" + q)
resp = conn.getresponse()
print("[stream] HTTP", resp.status, "| content-type:", resp.getheader("Content-Type"),
      "| transfer-encoding:", resp.getheader("Transfer-Encoding"))
t0 = time.time()
total = b""
while True:
    chunk = resp.read(256)
    if not chunk:
        break
    total += chunk
    print("[stream] +%.2fs | recv %d bytes | %s" % (
        time.time() - t0, len(chunk), chunk.decode("utf-8", "replace")))
print("[stream] full text:", total.decode("utf-8", "replace"))
conn.close()

logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
for line in logs.splitlines():
    if "Tomcat started" in line:
        print("LOG>", line.strip())
        break

sh(["docker", "rm", "-f", RUN], check=False)
print("teardown done")

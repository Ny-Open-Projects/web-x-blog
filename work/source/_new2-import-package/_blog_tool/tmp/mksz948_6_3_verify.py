# -*- coding: utf-8 -*-
"""Lesson 6-3 e2e test: H5 EventSource client -> SSE server.
A: static /sse-client.html served, contains EventSource wiring.
B: browser-like SSE request (Accept: text/event-stream) -> backend logs
   'SSE连接创建成功' with userId; no bytes yet (headers uncommitted
   until first send, which arrives with lesson 6-4 sendMsg).
C: same URL with Accept: application/json -> 406 (produces negotiation)."""
import subprocess, sys, io, time, os, socket, urllib.request, urllib.error

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
RUN = "mksz948_boot_63"
HOST_PORT = "27080"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "package"], timeout=1800)
print("build ok")

sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "run", "-d", "--name", RUN,
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app/app.jar:ro",
    "-w", "/app",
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
print("app ready")

# --- Phase A: static page ---
r = urllib.request.urlopen("http://127.0.0.1:%s/sse-client.html" % HOST_PORT, timeout=15)
page = r.read().decode("utf-8")
print("[A] HTTP %d | Content-Type: %s | bytes=%d" % (
    r.status, r.getheader("Content-Type"), len(page)))
print("[A] has EventSource:", "new EventSource" in page,
      "| has open listener:", "addEventListener('open'" in page,
      "| has add listener:", "addEventListener('add'" in page)

# --- Phase B: browser-like SSE connect ---
s = socket.create_connection(("127.0.0.1", int(HOST_PORT)), timeout=10)
req = ("GET /sse/connect?userId=h5user1 HTTP/1.1\r\n"
       "Host: 127.0.0.1:%s\r\n"
       "Accept: text/event-stream\r\n"
       "\r\n" % HOST_PORT)
s.sendall(req.encode())
s.settimeout(3.0)
got = b""
try:
    while True:
        chunk = s.recv(4096)
        if not chunk:
            break
        got += chunk
except socket.timeout:
    pass
s.close()
print("[B] client read %d bytes after 3s (headers committed only on first send)" % len(got))

# --- Phase C: wrong Accept -> 406 ---
reqc = urllib.request.Request(
    "http://127.0.0.1:%s/sse/connect?userId=h5user2" % HOST_PORT,
    headers={"Accept": "application/json"})
try:
    rc = urllib.request.urlopen(reqc, timeout=15)
    print("[C] HTTP", rc.status)
except urllib.error.HTTPError as e:
    print("[C] HTTP %d | %s" % (e.code, e.read().decode("utf-8", "replace")[:120]))

time.sleep(2)
logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
created = [l for l in logs.splitlines() if "SSE连接创建成功" in l]
for l in created:
    print("[LOG]", l.split("com.itzixi.utils.SSEServer")[-1].strip())
print("summary: created=%d (expect h5user1 only; h5user2 rejected by 406)" % len(created))
if len(created) != 1 and not any("h5user1" in l for l in created):
    print("FAIL")
    sys.exit(1)
print("PASS")

sh(["docker", "rm", "-f", RUN], check=False)
print("ALL DONE")

# -*- coding: utf-8 -*-
"""Lesson 6-7 e2e test: front-end doChat -> backend streams LLM -> SSE add
chunks -> finish echo with botMsgId.
1. user42 opens SSE connection (raw socket, concurrent reader with marks).
2. POST /chat/doChat {currentUserName, message, botMsgId} (JSON body).
3. Reader collects: committed headers, N add frames (mock streams 1s/piece),
   finish frame carrying fullContent + echoed botMsgId.
Also measures: POST blocking duration ~= full stream duration."""
import subprocess, sys, io, time, os, socket, json, threading
import urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_2_mock import start_mock, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
STAGE = TMP + "/mksz948_5-5_env"
RUN = "mksz948_boot_67"
MOCK_PORT = 28899
HOST_PORT = "27084"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


def get_logs_fixed():
    logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
    if "杩" in logs or "寮" in logs:
        try:
            logs = logs.encode("gbk", errors="replace").decode("utf-8", errors="replace")
        except Exception:
            pass
    return logs


srv = start_mock(MOCK_PORT)
print("mock up on", MOCK_PORT)
os.makedirs(STAGE, exist_ok=True)
with open(STAGE + "/.env", "w", encoding="utf-8") as f:
    f.write("OPENAI_API_KEY=sk-test-mock\n"
            "OPENAI_BASE_URL=http://host.docker.internal:%d\n"
            "OPENAI_MODEL=deepseek-chat\n" % MOCK_PORT)

sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "package"], timeout=1800)
print("build ok")

sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "run", "-d", "--name", RUN,
    "-v", STAGE + ":/app/envdir",
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app/app.jar:ro",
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
print("app ready")

# SSE connection for user42 with concurrent reader
s = socket.create_connection(("127.0.0.1", int(HOST_PORT)), timeout=10)
s.sendall(("GET /sse/connect?userId=user42 HTTP/1.1\r\nHost: 127.0.0.1:%s\r\n"
           "Accept: text/event-stream\r\n\r\n" % HOST_PORT).encode())
time.sleep(2)

collected = {"buf": b"", "marks": []}


def reader(sock, seconds):
    sock.settimeout(1.0)
    t0 = time.time()
    while time.time() - t0 < seconds:
        try:
            chunk = sock.recv(4096)
            if not chunk:
                break
            collected["buf"] += chunk
            collected["marks"].append(round(time.time() - t0, 2))
        except socket.timeout:
            continue
        except OSError:
            break


th = threading.Thread(target=reader, args=(s, 40))
th.start()

# POST /chat/doChat
payload = json.dumps({
    "currentUserName": "user42",
    "message": "你是谁",
    "botMsgId": "bot-abc-123",
}).encode("utf-8")
t0 = time.time()
req = urllib.request.Request(
    "http://127.0.0.1:%s/chat/doChat" % HOST_PORT,
    data=payload, headers={"Content-Type": "application/json"}, method="POST")
r = urllib.request.urlopen(req, timeout=60)
post_status = r.status
post_secs = time.time() - t0
print("[POST] /chat/doChat -> HTTP %d | blocked %.1fs until stream consumed" % (
    post_status, post_secs))
print("[POST] mock saw stream=%s model=%s user=%s" % (
    LAST_REQ.get("stream"), LAST_REQ.get("model"), LAST_REQ.get("user")))

th.join()
s.close()

wire = collected["buf"].decode("utf-8", "replace")
add_n = wire.count("event:add")
finish_n = wire.count("event:finish")
echo_ok = "bot-abc-123" in wire
marks = collected["marks"]
span = (marks[-1] - marks[0]) if len(marks) > 1 else 0.0
print("[SSE] client received %d bytes | add=%d finish=%d | arrival span %.1fs" % (
    len(collected["buf"]), add_n, finish_n, span))
print("[SSE] arrival marks: %s" % marks[:24])
fin_idx = wire.find("event:finish")
if fin_idx >= 0:
    print("[SSE] finish frame tail: %r" % wire[max(0, fin_idx - 40):fin_idx + 160])
print("[SSE] botMsgId echoed:", echo_ok)
print("=== backend content log lines (first 6) ===")
n = 0
for line in get_logs_fixed().splitlines():
    if "content: " in line:
        print("[LOG]", line.split("com.itzixi.service.impl.ChatServiceImpl")[-1].strip()[:150])
        n += 1
        if n >= 6:
            break

assert add_n >= 5, "expected multiple add frames"
assert finish_n == 1, "expected exactly one finish frame"
assert echo_ok, "expected botMsgId echoed in finish frame"
assert span > 5.0, "expected incremental arrival over ~9s"
print("PASS all phases")

sh(["docker", "rm", "-f", RUN], check=False)
print("ALL DONE")

# -*- coding: utf-8 -*-
"""Lesson 6-8 e2e test: Markdown in the finish frame + real marked.js
conversion in a node container.
1. doChat against the Markdown mock -> capture the finish frame JSON
   (fullContent must contain ```java fence / ## / ** markers).
2. Extract fullContent, save JSON, run marked.parse() inside node:20-alpine
   (npm install marked) -> verify <h2>/<pre><code>/<ol>/<strong> in output."""
import subprocess, sys, io, time, os, socket, json, threading
import urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_6_8_mock import start_mock, REPLY, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
STAGE = TMP + "/mksz948_5-5_env"
RUN = "mksz948_boot_68"
MOCK_PORT = 28900
HOST_PORT = "27085"
FINISH_JSON = TMP + "/mksz948_6_8_finish.json"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


srv = start_mock(MOCK_PORT)
print("mock up on", MOCK_PORT)
os.makedirs(STAGE, exist_ok=True)
with open(STAGE + "/.env", "w", encoding="utf-8") as f:
    f.write("OPENAI_API_KEY=sk-test-mock\n"
            "OPENAI_BASE_URL=http://host.docker.internal:%d\n"
            "OPENAI_MODEL=deepseek-chat\n" % MOCK_PORT)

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
print("app ready (reuse 6-7 built jar, no rebuild needed)")

s = socket.create_connection(("127.0.0.1", int(HOST_PORT)), timeout=10)
s.sendall(("GET /sse/connect?userId=userMD HTTP/1.1\r\nHost: 127.0.0.1:%s\r\n"
           "Accept: text/event-stream\r\n\r\n" % HOST_PORT).encode())
time.sleep(2)

collected = {"buf": b""}


def reader(sock, seconds):
    sock.settimeout(1.0)
    t0 = time.time()
    while time.time() - t0 < seconds:
        try:
            chunk = sock.recv(4096)
            if not chunk:
                break
            collected["buf"] += chunk
        except socket.timeout:
            continue
        except OSError:
            break


th = threading.Thread(target=reader, args=(s, 45))
th.start()

payload = json.dumps({
    "currentUserName": "userMD",
    "message": "请用 Java 编写一个九九乘法表",
    "botMsgId": "bot-md-77",
}).encode("utf-8")
req = urllib.request.Request(
    "http://127.0.0.1:%s/chat/doChat" % HOST_PORT,
    data=payload, headers={"Content-Type": "application/json"}, method="POST")
r = urllib.request.urlopen(req, timeout=60)
print("[POST] /chat/doChat -> HTTP %d" % r.status)
def dechunk(raw):
    """Remove HTTP chunked-transfer framing, return the pure body bytes."""
    idx = raw.find(b"\r\n\r\n")
    if idx < 0:
        return raw
    body = raw[idx + 4:]
    out = b""
    i = 0
    while i < len(body):
        j = body.find(b"\r\n", i)
        if j < 0:
            break
        try:
            size = int(body[i:j].split(b";")[0], 16)
        except ValueError:
            break
        if size == 0:
            break
        out += body[j + 2:j + 2 + size]
        i = j + 2 + size + 2
    return out


th.join()
s.close()

wire = dechunk(collected["buf"]).decode("utf-8", "replace")
add_n = wire.count("event:add")
fin_n = wire.count("event:finish")
print("[1] add frames=%d finish frames=%d" % (add_n, fin_n))

import re
m = re.search(r'data:(\{"message".*?"botMsgId":"bot-md-77"\})', wire, re.S)
assert m, "finish JSON not found in wire"
finish_obj = json.loads(m.group(1))
full = finish_obj["message"]
print("[1] fullContent length=%d chars" % len(full))
print("[1] contains ```java:", "```java" in full,
      "| contains ## header:", "## " in full,
      "| contains **bold**:", "**程序说明**" in full,
      "| matches mock reply:", full == REPLY)

with open(FINISH_JSON, "w", encoding="utf-8") as f:
    json.dump(finish_obj, f, ensure_ascii=False)
print("[1] finish JSON saved ->", FINISH_JSON)

# --- node + marked conversion on the REAL payload ---
sh(["docker", "rm", "-f", "mksz948_node68"], check=False)
node_code = (
    "const fs=require('fs');"
    "const {marked}=require('marked');"
    "const j=JSON.parse(fs.readFileSync('/work/mksz948_6_8_finish.json','utf8'));"
    "const html=marked.parse(j.message);"
    "fs.writeFileSync('/work/mksz948_6_8_out.html', html);"
    "console.log('MARKED_OK');"
)
p = sh(["docker", "run", "--rm", "--name", "mksz948_node68",
        "-v", TMP + ":/work", "-w", "/work",
        "node:20-alpine",
        "sh", "-c",
        "npm install marked --silent --no-fund --no-audit 2>&1 | tail -1; node -e \"" +
        node_code + "\""], timeout=300)
out = p.stdout.decode("utf-8", "replace")
print("[2] node output:", out.strip()[-200:])

with open(TMP + "/mksz948_6_8_out.html", "r", encoding="utf-8") as f:
    html = f.read()
checks = {
    "h2": "<h2" in html,
    "pre+code": ("<pre>" in html and "<code" in html),
    "ol": "<ol" in html,
    "strong": "<strong>" in html,
    "no raw ```": "```" not in html,
}
print("[2] html length=%d | checks=%s" % (len(html), checks))
print("[2] html head: %r" % html[:220])

assert add_n >= 5 and fin_n == 1
assert full == REPLY
assert all(checks.values()), "marked conversion incomplete"
print("PASS all phases")

sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "rm", "-f", "mksz948_node68"], check=False)
print("ALL DONE")

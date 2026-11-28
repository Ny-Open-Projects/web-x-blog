# -*- coding: utf-8 -*-
"""Lesson 7-7 e2e test: the full RAG loop with SSE.
1. redis-stack + lexical-embedding + context-aware mock.
2. upload handbook (4 chunks) + iphone Q&A manual (9 chunks).
3. SSE reader on /sse/connect?userId=userRag; three POST /rag/search:
   T1 调整屏幕亮度      -> answer grounded in context (brightness)
   T2 如何保证个人信息安全 -> security answer from context
   T3 明天北京的天气怎么样 -> 不知道 (not in KB)
4. Also capture the REAL assembled prompt from docker logs (the course
   code prints it) and verify {context}/{question} were substituted."""
import subprocess, sys, io, time, os, http.client, json, socket, threading
import urllib.request
import urllib.parse

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_7_7_mock import start_mock, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
STAGE = TMP + "/mksz948_5-5_env"
DOC1 = TMP + "/mksz948_7_4_doc/staff-handbook.txt"
DOC2 = TMP + "/mksz948_7_6_doc/iphone-manual.txt"
RUN = "mksz948_boot_77"
REDIS_RUN = "mksz948-redis-stack"
MOCK_PORT = 28903
HOST_PORT = "27090"
REDIS_PORT = 26379


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(map(str, cmd)))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


def upload(filename, path):
    with open(path, "rb") as f:
        content = f.read()
    boundary = "----mksz948boundary"
    part = ("--%s\r\n"
            "Content-Disposition: form-data; name=\"file\"; "
            "filename=\"%s\"\r\n"
            "Content-Type: text/plain\r\n\r\n" % (boundary, filename)).encode("utf-8")
    body = part + content + ("\r\n--%s--\r\n" % boundary).encode("utf-8")
    conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=120)
    conn.request("POST", "/rag/uploadRagDoc", body=body, headers={
        "Content-Type": "multipart/form-data; boundary=%s" % boundary,
        "Content-Length": str(len(body)),
    })
    r = conn.getresponse()
    out = json.loads(r.read().decode("utf-8", "replace"))
    conn.close()
    return r.status, out


def sse_connect(user_id):
    s = socket.create_connection(("127.0.0.1", int(HOST_PORT)), timeout=10)
    s.sendall(("GET /sse/connect?userId=%s HTTP/1.1\r\nHost: 127.0.0.1:%s\r\n"
               "Accept: text/event-stream\r\n\r\n" % (user_id, HOST_PORT)).encode())
    return s


def dechunk(raw):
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


def rag_search(message, bot_msg_id):
    payload = json.dumps({
        "currentUserName": "userRag",
        "message": message,
        "botMsgId": bot_msg_id,
    }).encode("utf-8")
    req = urllib.request.Request(
        "http://127.0.0.1:%s/rag/search" % HOST_PORT,
        data=payload, headers={"Content-Type": "application/json"}, method="POST")
    t0 = time.time()
    r = urllib.request.urlopen(req, timeout=90)
    return r.status, time.time() - t0


def read_sse(seconds):
    """Concurrent reader: returns (sock, thread, collected)."""
    s = sse_connect("userRag")
    collected = {"buf": b"", "marks": []}

    def run():
        s.settimeout(1.0)
        t0 = time.time()
        while time.time() - t0 < seconds:
            try:
                chunk = s.recv(4096)
                if not chunk:
                    break
                collected["buf"] += chunk
                collected["marks"].append(round(time.time() - t0, 2))
                if b"event:finish" in collected["buf"]:
                    break  # finish frame arrived, we are done
            except socket.timeout:
                continue
            except OSError:
                break

    th = threading.Thread(target=run)
    th.start()
    return s, th, collected


def parse_frames(wire):
    """Dechunked SSE wire -> list of (event, data) tuples."""
    frames = []
    blocks = [b for b in wire.split("\n\n") if b.strip()]
    for b in blocks:
        event = None
        data_lines = []
        for line in b.split("\n"):
            if line.startswith("event:"):
                event = line[len("event:"):].strip()
            elif line.startswith("data:"):
                data_lines.append(line[len("data:"):])
        if data_lines:
            frames.append((event or "message", "\n".join(data_lines)))
    return frames


def get_logs_fixed():
    logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
    if "杩" in logs or "寮" in logs:
        try:
            logs = logs.encode("gbk", errors="replace").decode("utf-8", "replace")
        except Exception:
            pass
    return logs


srv = start_mock(MOCK_PORT)
with open(STAGE + "/.env", "w", encoding="utf-8") as f:
    f.write("OPENAI_API_KEY=sk-test-mock\n"
            "OPENAI_BASE_URL=http://host.docker.internal:%d\n"
            "OPENAI_MODEL=deepseek-chat\n"
            "REDIS_HOST=host.docker.internal\n"
            "REDIS_PORT=%d\n"
            "REDIS_PASSWORD=123456\n" % (MOCK_PORT, REDIS_PORT))

sh(["docker", "rm", "-f", REDIS_RUN], check=False)
sh(["docker", "run", "-d", "--name", REDIS_RUN,
    "-p", "%d:6379" % REDIS_PORT,
    "-e", "REDIS_ARGS=--requirepass 123456",
    "redis/redis-stack:latest"])
time.sleep(4)

sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "-DskipTests", "package"], timeout=1800)
print("build ok")

sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "run", "-d", "--name", RUN,
    "-v", STAGE + ":/app/envdir",
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app/app.jar:ro",
    "-w", "/app/envdir",
    "-p", HOST_PORT + ":7070",
    "eclipse-temurin:21", "java", "-jar", "/app/app.jar"])

deadline = time.time() + 150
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

code, out1 = upload("staff-handbook.txt", DOC1)
code, out2 = upload("iphone-manual.txt", DOC2)
print("[upload] handbook=%d iphone=%d -> HTTP %d/%d" % (
    len(out1["data"]), len(out2["data"]), code, code))
time.sleep(2)

results = {}
for tag, q, bid in (
        ("T1", "调整屏幕亮度", "bot-rag-1"),
        ("T2", "如何保证个人信息安全", "bot-rag-2"),
        ("T3", "明天北京的天气怎么样", "bot-rag-3")):
    s, th, col = read_sse(45)
    time.sleep(1)
    status, dur = rag_search(q, bid)
    th.join()
    s.close()
    wire = dechunk(col["buf"]).decode("utf-8", "replace")
    frames = parse_frames(wire)
    adds = [d for ev, d in frames if ev == "add"]
    fins = [d for ev, d in frames if ev == "finish"]
    full = "".join(adds)
    import re as _re
    bot_ok = bool(fins) and bid == _re.search(r'"botMsgId":"([^"]+)"',
                                              fins[0]).group(1)
    results[tag] = {"add": len(adds), "finish": len(fins), "full": full,
                    "bot_ok": bool(bot_ok), "dur": dur,
                    "marks": col["marks"]}
    print("[%s] %s -> HTTP %d | blocked %.1fs | add=%d finish=%d" % (
        tag, q, status, dur, len(adds), len(fins)))
    print("[%s] full answer: %s" % (tag, full))
    print("[%s] botMsgId echoed: %s | arrival marks: %s" % (
        tag, results[tag]["bot_ok"], col["marks"][:10]))

# T1 grounded answer, T2 grounded answer, T3 不知道
assert "亮度滑条" in results["T1"]["full"], "T1 answer not grounded"
assert "强密码" in results["T2"]["full"], "T2 answer not grounded"
assert results["T3"]["full"] == "不知道。", "T3 should reply 不知道"
assert all(results[t]["bot_ok"] and results[t]["finish"] == 1
           for t in ("T1", "T2", "T3")), "finish frames malformed"
assert results["T1"]["add"] >= 2, "expected streamed add chunks"

# real assembled prompt from backend logs
logs = get_logs_fixed()
prompts = []
lines = logs.splitlines()
for i, l in enumerate(lines):
    if "【上下文】" in l:
        prompts.append("\n".join(lines[i:i + 12]))
print("[PROMPT] assembled prompt occurrences: %d" % len(prompts))
assert prompts, "no assembled prompt found in backend logs"
assert any("亮度滑条" in p for p in prompts), \
    "T1 prompt should contain retrieved brightness context"

# dump prompts + answers to a utf-8 file for accurate quoting
with open(TMP + "/mksz948_7_7_prompt.txt", "w", encoding="utf-8") as f:
    for i, p in enumerate(prompts):
        f.write("===== assembled prompt #%d =====\n%s\n\n" % (i + 1, p))
    for tag in ("T1", "T2", "T3"):
        f.write("===== %s full answer =====\n%s\n\n" % (
            tag, results[tag]["full"]))
print("[PROMPT] dumped to mksz948_7_7_prompt.txt")

print("PASS all phases")

sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "rm", "-f", REDIS_RUN], check=False)
print("ALL DONE (containers removed)")

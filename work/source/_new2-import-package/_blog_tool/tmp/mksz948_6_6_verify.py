# -*- coding: utf-8 -*-
"""Lesson 6-6 e2e test: broadcast + streamed add events.
1. connect userA/userB/userC; GET /sse/sendMessageAll -> all 3 receive
   the message event frame.
2. GET /sse/sendMessageAdd?userId=userA -> 10 add events arriving
   incrementally (~200ms apart), count == 10.
3. disconnect userC; broadcast #1 -> userA/userB receive, userC silent
   (TCP buffer, per lesson 6-4); broadcast #2 -> userC Broken pipe +
   removal in logs, others unaffected."""
import subprocess, sys, io, time, os, socket, urllib.request, urllib.parse

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
RUN = "mksz948_boot_66"
HOST_PORT = "27083"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


def raw_sse(user_id):
    s = socket.create_connection(("127.0.0.1", int(HOST_PORT)), timeout=10)
    req = ("GET /sse/connect?userId=%s HTTP/1.1\r\nHost: 127.0.0.1:%s\r\n"
           "Accept: text/event-stream\r\n\r\n" % (user_id, HOST_PORT))
    s.sendall(req.encode())
    return s


def read_for(s, seconds):
    s.settimeout(1.0)
    buf = b""
    marks = []
    deadline = time.time() + seconds
    while time.time() < deadline:
        try:
            chunk = s.recv(4096)
            if not chunk:
                break
            buf += chunk
            marks.append(round(time.time() - (deadline - seconds), 2))
        except socket.timeout:
            continue
        except OSError:
            break
    return buf, marks


def call(path):
    r = urllib.request.urlopen("http://127.0.0.1:%s%s" % (HOST_PORT, path), timeout=30)
    return r.status, r.read().decode("utf-8")


def get_logs_fixed():
    logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
    if "杩" in logs or "寮" in logs:
        try:
            logs = logs.encode("gbk", errors="replace").decode("utf-8", errors="replace")
        except Exception:
            pass
    return logs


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

# --- Phase 1: broadcast to 3 clients ---
sa, sb, sc = raw_sse("userA"), raw_sse("userB"), raw_sse("userC")
time.sleep(2)
msg = urllib.parse.quote("群发测试：大家好")
code, body = call("/sse/sendMessageAll?message=" + msg)
print("[1] /sse/sendMessageAll -> HTTP %d | body: %s" % (code, body))
time.sleep(2)
frames = {}
for name, s in (("userA", sa), ("userB", sb), ("userC", sc)):
    buf, _ = read_for(s, 3)
    txt = buf.decode("utf-8", "replace")
    frames[name] = "群发测试" in txt and "event:message" in txt
    print("[1] %s received broadcast: %s (%d bytes)" % (name, frames[name], len(buf)))
sa.close(); sb.close(); sc.close()
time.sleep(2)

# --- Phase 2: 10 streamed add events (reader runs CONCURRENTLY with sends) ---
import threading
s2 = raw_sse("userX")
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


th = threading.Thread(target=reader, args=(s2, 6))
th.start()
time.sleep(1)  # reader is in place before sends begin
code, body = call("/sse/sendMessageAdd?userId=userX&message=" + urllib.parse.quote("分片"))
print("[2] /sse/sendMessageAdd -> HTTP %d | body: %s" % (code, body))
th.join()
s2.close()
txt = collected["buf"].decode("utf-8", "replace")
add_count = txt.count("event:add")
marks = collected["marks"]
span = (marks[-1] - marks[0]) if len(marks) > 1 else 0.0
print("[2] add events received: %d | arrival span: %.1fs | arrival marks: %s" % (
    add_count, span, marks[:14]))

# --- Phase 3: dead client during broadcast ---
s3a, s3b = raw_sse("liveA"), raw_sse("liveB")
s3c = raw_sse("deadC")
time.sleep(2)
s3c.close()  # deadC aborts before any data was sent
time.sleep(2)
code, body = call("/sse/sendMessageAll?message=" + urllib.parse.quote("第一次广播"))
print("[3a] broadcast #1 -> HTTP %d" % code)
time.sleep(2)
ba, _ = read_for(s3a, 2)
bb, _ = read_for(s3b, 2)
print("[3a] liveA got: %s | liveB got: %s" % ("第一次广播" in ba.decode("utf-8", "replace"),
                                              "第一次广播" in bb.decode("utf-8", "replace")))
code, body = call("/sse/sendMessageAll?message=" + urllib.parse.quote("第二次广播"))
print("[3b] broadcast #2 -> HTTP %d" % code)
time.sleep(2)
ba, _ = read_for(s3a, 2)
bb, _ = read_for(s3b, 2)
print("[3b] liveA got: %s | liveB got: %s" % ("第二次广播" in ba.decode("utf-8", "replace"),
                                              "第二次广播" in bb.decode("utf-8", "replace")))
s3a.close(); s3b.close()
time.sleep(2)

logs = get_logs_fixed()
print("=== key log lines ===")
for line in logs.splitlines():
    if "deadC" in line or ("SSE异常" in line and "Broken pipe" in line):
        print("[LOG]", line.split("com.itzixi.utils.SSEServer")[-1].strip()[:170])
print("summary: deadC_removed=%d broken_pipe=%d" % (
    logs.count("移除的用户ID为：deadC"), logs.count("Broken pipe")))

assert all(frames.values()), "phase 1 failed: some client missed broadcast"
assert add_count == 10, "phase 2 failed: expected 10 add events"
assert logs.count("移除的用户ID为：deadC") >= 1, "phase 3 failed: deadC not removed"
print("PASS all phases")

sh(["docker", "rm", "-f", RUN], check=False)
print("ALL DONE")

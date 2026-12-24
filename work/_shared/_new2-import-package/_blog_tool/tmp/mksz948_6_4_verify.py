# -*- coding: utf-8 -*-
"""Lesson 6-4 e2e test: single-message push over SSE.
1. connect userA (raw socket), GET /sse/sendMessage?userId=userA&message=...
   -> HTTP "OK"; client socket receives committed headers + wire event
   with id/event/data fields.
2. send to a userId that never connected -> "OK" silently (no-op).
3. connect userB, disconnect, then send -> IOException -> removal log
   (send exposes dead connections, closing the 6-2 zombie gap)."""
import subprocess, sys, io, time, os, socket, urllib.request, urllib.parse

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
RUN = "mksz948_boot_64"
HOST_PORT = "27081"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


def raw_sse(path, user_id):
    s = socket.create_connection(("127.0.0.1", int(HOST_PORT)), timeout=10)
    req = ("GET %s?userId=%s HTTP/1.1\r\nHost: 127.0.0.1:%s\r\n"
           "Accept: text/event-stream\r\n\r\n" % (path, user_id, HOST_PORT))
    s.sendall(req.encode())
    return s


def read_for(s, seconds):
    s.settimeout(1.0)
    buf = b""
    deadline = time.time() + seconds
    while time.time() < deadline:
        try:
            chunk = s.recv(4096)
            if not chunk:
                break
            buf += chunk
        except socket.timeout:
            continue
        except OSError:
            break
    return buf


def send_msg(user_id, message):
    url = ("http://127.0.0.1:%s/sse/sendMessage?userId=%s&message=%s"
           % (HOST_PORT, urllib.parse.quote(user_id), urllib.parse.quote(message)))
    r = urllib.request.urlopen(url, timeout=15)
    return r.status, r.read().decode("utf-8")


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

# --- Phase 1: connected user receives the message ---
sa = raw_sse("/sse/connect", "userA")
time.sleep(2)
code, body = send_msg("userA", "测试消息：你好，SSE！")
print("[1] /sse/sendMessage -> HTTP %d | body: %s" % (code, body))
wire = read_for(sa, 4)
sa.close()
print("[1] client received %d bytes" % len(wire))
print("[1] raw wire: %r" % wire)
txt = wire.decode("utf-8", "replace")
ok1 = ("event:message" in txt and "id:userA" in txt and "测试消息" in txt)
print("[1] has id:userA:", "id:userA" in txt,
      "| has event:message:", "event:message" in txt,
      "| has payload:", "测试消息" in txt)

# --- Phase 2: send to unknown user ---
code2, body2 = send_msg("nobody", "这条消息没人收")
print("[2] send to unknown user -> HTTP %d | body: %s" % (code2, body2))

# --- Phase 3: dead connection -> first send may succeed silently (TCP
# buffering), the SECOND write surfaces IOException -> removal ---
sb = raw_sse("/sse/connect", "userB")
time.sleep(2)
sb.close()  # client aborts; server has not sent anything yet
time.sleep(2)
code3, body3 = send_msg("userB", "第一次发送：写进缓冲区")
print("[3a] first send to disconnected userB -> HTTP %d | body: %s" % (code3, body3))
time.sleep(2)
code3b, body3b = send_msg("userB", "第二次发送：这次该报错了")
print("[3b] second send to disconnected userB -> HTTP %d | body: %s" % (code3b, body3b))
time.sleep(2)

logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
# repair garbled CJK (utf-8 bytes shown as gbk) if present
if "杩" in logs or "寮" in logs:
    try:
        logs2 = logs.encode("gbk", errors="replace").decode("utf-8", errors="replace")
        if "SSE" in logs2:
            logs = logs2
    except Exception:
        pass
print("=== SSEServer log lines ===")
for line in logs.splitlines():
    if any(k in line for k in ("SSE连接创建成功", "SSE超时", "SSE完成", "SSE异常", "SSE连接被移除")):
        print("[LOG]", line.split("com.itzixi.utils.SSEServer")[-1].strip())
print("summary: userB_mentions=%d | userB_removed=%d | SSE异常=%d" % (
    logs.count("userB"), logs.count("移除的用户ID为：userB"), logs.count("SSE异常")))

assert ok1, "phase 1 failed: client did not receive id/event/data"
assert code2 == 200 and body2 == "OK", "phase 2 failed"
assert logs.count("移除的用户ID为：userB") >= 1, "phase 3 failed: dead conn not removed"
print("PASS all phases")

sh(["docker", "rm", "-f", RUN], check=False)
print("ALL DONE")

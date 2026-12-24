# -*- coding: utf-8 -*-
"""Lesson 6-2 e2e test (raw socket edition).
Key insight: SseEmitter with NO data sent never commits the response, so
http.client.getresponse() would block forever. Raw sockets let us observe:
1. /sse/connect (0L): held 40s -> no data, no close, NO timeout callback.
2. /sse/connect/short (3000L): server closes ~3s -> SSE超时 + removal logs.
3. /sse/connect/default (no-arg): closes ~30s -> proves default 30s claim.
4. two users connect -> two creation logs in ConcurrentHashMap registry."""
import subprocess, sys, io, time, os, socket

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
RUN = "mksz948_boot_62"
HOST_PORT = "27078"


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
    req = ("GET %s?userId=%s HTTP/1.1\r\nHost: 127.0.0.1:%s\r\n\r\n"
           % (path, user_id, HOST_PORT))
    s.sendall(req.encode())
    return s


def drain(s, max_seconds):
    """recv until close or deadline; returns (elapsed, bytes, closed_by_server)."""
    t0 = time.time()
    total = b""
    s.settimeout(1.0)
    while time.time() - t0 < max_seconds:
        try:
            chunk = s.recv(4096)
            if not chunk:
                return time.time() - t0, total, True
            total += chunk
        except socket.timeout:
            continue
        except (ConnectionResetError, OSError):
            return time.time() - t0, total, True
    return time.time() - t0, total, False


# build & run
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
print("app ready (no .env: ignoreIfMissing keeps boot clean)")

# --- Phase 1: 0L -> hold 40s, expect no data & no timeout ---
s1 = raw_sse("/sse/connect", "zhangsan")
held, total, closed = drain(s1, 40)
s1.close()
print("[1] 0L emitter: held %.1fs | bytes=%d | closed_by_server=%s" % (held, len(total), closed))
print("[1] raw bytes: %r" % total[:160])

# --- Phase 2: two users connect together ---
sa = raw_sse("/sse/connect", "userA")
sb = raw_sse("/sse/connect", "userB")
held_a, _, closed_a = drain(sa, 3)
held_b, _, closed_b = drain(sb, 3)
sa.close()
sb.close()
print("[2] userA held %.1fs closed=%s | userB held %.1fs closed=%s" % (
    held_a, closed_a, held_b, closed_b))

# --- Phase 3: 3000L -> server closes ~3s ---
s3 = raw_sse("/sse/connect/short", "lisi")
held3, total3, closed3 = drain(s3, 15)
s3.close()
print("[3] 3000L emitter: closed after %.1fs | closed_by_server=%s | raw: %r" % (
    held3, closed3, total3[:160]))

# --- Phase 4: default constructor -> closes ~30s ---
s4 = raw_sse("/sse/connect/default", "wangwu")
held4, total4, closed4 = drain(s4, 60)
s4.close()
print("[4] default emitter: closed after %.1fs | closed_by_server=%s" % (held4, closed4))

time.sleep(3)
logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
print("=== SSEServer log lines ===")
n = 0
for line in logs.splitlines():
    if any(k in line for k in ("SSE连接创建成功", "SSE超时", "SSE完成", "SSE异常", "SSE连接被移除")):
        seg = line.split("] ", 1)[-1]
        print("[LOG]", seg[:170])
        n += 1
print("SSE log lines:", n)

created = logs.count("SSE连接创建成功")
timeout_n = logs.count("SSE超时")
removed_n = logs.count("SSE连接被移除")
print("summary: created=%d timeout=%d removed=%d" % (created, timeout_n, removed_n))
assert created >= 3, "expected >=3 connections (zhangsan, userA, userB)"
assert timeout_n >= 2, "expected timeout callbacks for lisi + wangwu"
assert closed3 and held3 < 8, "3000L should close ~3s"
assert closed4 and 25 < held4 < 45, "default should close ~30s"
assert not closed and len(total) == 0, "0L should hold open with no data"
print("[1] PASS 0L no-timeout; [3] PASS 3s timeout; [4] PASS ~30s default timeout")

sh(["docker", "rm", "-f", RUN], check=False)
print("ALL DONE")

# -*- coding: utf-8 -*-
"""Lesson 5-3 e2e test: AOP @Around aspect timing service methods.
Phase A: clean app -> sync call logs INFO, streaming call logs ~0ms
         (proves Flux async pitfall).
Phase B: patched app with Thread.sleep(6000) in chatTest and
         Thread.sleep(2500) in streamStr -> ERROR / WARN branches.
Runs against OpenAI-compatible mock (mksz948_5_2_mock)."""
import subprocess, sys, io, time, os, urllib.request, urllib.parse, http.client

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_2_mock import start_mock

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
IMPL = APP + "/src/main/java/com/itzixi/service/impl/ChatServiceImpl.java"

CLEAN_IMPL = None  # saved at startup
MOCK_PORT = 28893
RUN = "mksz948_boot_53"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


def build(tag):
    sh(["docker", "run", "--rm",
        "-v", APP + ":/work", "-w", "/work",
        "-v", M2 + ":/root/.m2",
        "maven:3.9-eclipse-temurin-21",
        "mvn", "-B", "-q", "package"], timeout=1800)
    print("build", tag, "ok")


def run_app(port):
    sh(["docker", "rm", "-f", RUN], check=False)
    sh(["docker", "run", "-d", "--name", RUN,
        "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app.jar:ro",
        "-p", str(port) + ":7070",
        "-e", "AI_API_KEY=sk-test-mock",
        "-e", "AI_BASE_URL=http://host.docker.internal:%d" % MOCK_PORT,
        "eclipse-temurin:21", "java", "-jar", "/app.jar"])
    base = "http://127.0.0.1:" + str(port)
    deadline = time.time() + 120
    while time.time() < deadline:
        logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
        if "Tomcat started on port" in logs:
            time.sleep(2)  # let the servlet context fully settle
            return base
        time.sleep(2)
    print("APP NOT READY")
    sys.exit(1)


def call_and_report(phase, base):
    q = urllib.parse.quote("你是谁")
    # sync
    t0 = time.time()
    r = urllib.request.urlopen(base + "/hello/chat?message=" + q, timeout=90)
    print("[%s][sync] HTTP %d in %.2fs | body: %s" % (
        phase, r.status, time.time() - t0, r.read().decode("utf-8")))
    # streaming string: read everything, record duration
    conn = http.client.HTTPConnection("127.0.0.1", int(base.split(":")[-1]), timeout=120)
    conn.request("GET", "/hello/chat/stream/str?message=" + q)
    resp = conn.getresponse()
    t1 = time.time()
    total = b""
    while True:
        chunk = resp.read(256)
        if not chunk:
            break
        total += chunk
    print("[%s][stream] HTTP %d, full body read in %.2fs | text: %s" % (
        phase, resp.status, time.time() - t1, total.decode("utf-8", "replace")))
    conn.close()


def show_aspect_logs(phase):
    logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
    n = 0
    for line in logs.splitlines():
        if "com.itzixi.service.impl" in line and "毫秒" in line:
            print("[%s][ASPECT] %s" % (phase, line.strip()))
            n += 1
    print("[%s] aspect log lines: %d" % (phase, n))
    if n == 0:
        print("[%s] FAIL: aspect never fired" % phase)
        sys.exit(1)


SLEEP_BLOCK_6000 = ("        // e2e: simulate slow call\n"
                    "        try { Thread.sleep(6000); } catch "
                    "(InterruptedException e) { throw new RuntimeException(e); }\n")
SLEEP_BLOCK_2500 = ("        // e2e: simulate medium call\n"
                    "        try { Thread.sleep(2500); } catch "
                    "(InterruptedException e) { throw new RuntimeException(e); }\n")
ANCHOR_SYNC = "    public String chatTest(String prompt) {\n"
ANCHOR_STREAM = "    public Flux<String> streamStr(String prompt) {\n"


def patch_impl():
    with open(IMPL, "r", encoding="utf-8") as f:
        txt = f.read()
    assert ANCHOR_SYNC in txt and ANCHOR_STREAM in txt
    txt = txt.replace(ANCHOR_SYNC, ANCHOR_SYNC + SLEEP_BLOCK_6000, 1)
    txt = txt.replace(ANCHOR_STREAM, ANCHOR_STREAM + SLEEP_BLOCK_2500, 1)
    with open(IMPL, "w", encoding="utf-8") as f:
        f.write(txt)
    print("impl patched with sleeps")


def revert_impl():
    with open(IMPL, "w", encoding="utf-8") as f:
        f.write(CLEAN_IMPL)
    print("impl reverted to clean version")


with open(IMPL, "r", encoding="utf-8") as f:
    CLEAN_IMPL = f.read()

srv = start_mock(MOCK_PORT)
print("mock up on", MOCK_PORT)

# ---- Phase A: clean ----
build("A(clean)")
base = run_app(27073)
call_and_report("A", base)
show_aspect_logs("A")
sh(["docker", "rm", "-f", RUN], check=False)
print("phase A teardown done")

# ---- Phase B: with sleeps ----
patch_impl()
try:
    build("B(sleep)")
    base = run_app(27074)
    call_and_report("B", base)
    show_aspect_logs("B")
finally:
    sh(["docker", "rm", "-f", RUN], check=False)
    revert_impl()
print("ALL DONE")

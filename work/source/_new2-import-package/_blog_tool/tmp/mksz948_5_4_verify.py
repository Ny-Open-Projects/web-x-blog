# -*- coding: utf-8 -*-
"""Lesson 5-4 e2e test.
Phase A: run course TimeTest (JUnit, @SpringBootTest) inside maven container;
         capture StopWatch prettyPrint/shortSummary/total/taskCount output.
Phase B: run app with StopWatch-refactored ServiceLogAspect, call sync
         endpoint, capture aspect log line."""
import subprocess, sys, io, time, os, urllib.request, urllib.parse

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_2_mock import start_mock

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
RUN = "mksz948_boot_54"
MOCK_PORT = 28894


def sh(cmd, check=True, timeout=None, env=None):
    e = dict(os.environ)
    if env:
        e.update(env)
    p = subprocess.run(cmd, capture_output=True, timeout=timeout, env=e)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-4000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-4000:])
        sys.exit(1)
    return p


# ---- Phase A: TimeTest ----
print("=== PHASE A: mvn test -Dtest=TimeTest ===")
p = sh(["docker", "run", "--rm",
        "-v", APP + ":/work", "-w", "/work",
        "-v", M2 + ":/root/.m2",
        "-e", "AI_API_KEY=sk-test-mock",
        "-e", "AI_BASE_URL=http://host.docker.internal:%d" % MOCK_PORT,
        "maven:3.9-eclipse-temurin-21",
        "mvn", "-B", "test", "-Dtest=TimeTest"], timeout=1800)
out = p.stdout.decode("utf-8", "replace")
print("--- TimeTest surefire output ---")
rep = APP + "/target/surefire-reports/com.test.TimeTest-output.txt"
if os.path.exists(rep):
    with open(rep, "r", encoding="utf-8", errors="replace") as f:
        print(f.read())
else:
    print("(no surefire output file, dumping stdout tail)")
    print(out[-5000:])

# ---- Phase B: refactored aspect end-to-end ----
print("=== PHASE B: run app, sync call, check aspect log ===")
srv = start_mock(MOCK_PORT)
sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "package"], timeout=1800)
print("build ok")

sh(["docker", "run", "-d", "--name", RUN,
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app.jar:ro",
    "-p", "27074:7070",
    "-e", "AI_API_KEY=sk-test-mock",
    "-e", "AI_BASE_URL=http://host.docker.internal:%d" % MOCK_PORT,
    "eclipse-temurin:21", "java", "-jar", "/app.jar"])

base = "http://127.0.0.1:27074"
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

q = urllib.parse.quote("你是谁")
t0 = time.time()
r = urllib.request.urlopen(base + "/hello/chat?message=" + q, timeout=90)
print("[B][sync] HTTP %d in %.2fs | body: %s" % (
    r.status, time.time() - t0, r.read().decode("utf-8")))

logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
n = 0
for line in logs.splitlines():
    if "com.itzixi.service.impl" in line and "毫秒" in line:
        print("[B][ASPECT] %s" % line.strip())
        n += 1
print("[B] aspect log lines: %d" % n)
if n == 0:
    print("[B] FAIL: aspect never fired")
    sys.exit(1)

sh(["docker", "rm", "-f", RUN], check=False)
print("ALL DONE")

# -*- coding: utf-8 -*-
"""Lesson 5-5 e2e test: .env file driven config via dotenv-java.
Phase A: .env with deepseek-chat -> app starts WITHOUT any -e env vars,
         sync call works, mock receives model=deepseek-chat.
Phase B: switch .env to qwq-plus -> restart, mock receives model=qwq-plus.
Phase C: remove .env -> startup fails with unresolvable placeholder."""
import subprocess, sys, io, time, os, urllib.request, urllib.parse, shutil

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_5_mock import start_mock, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
STAGE = TMP + "/mksz948_5-5_env"
RUN = "mksz948_boot_55"
MOCK_PORT = 28895
HOST_PORT = "27075"

DOTENV_A = ("OPENAI_API_KEY=sk-test-mock\n"
            "OPENAI_BASE_URL=http://host.docker.internal:%d\n"
            "OPENAI_MODEL=deepseek-chat\n" % MOCK_PORT)
DOTENV_B = ("OPENAI_API_KEY=sk-qwen-mock\n"
            "OPENAI_BASE_URL=http://host.docker.internal:%d\n"
            "OPENAI_MODEL=qwq-plus\n" % MOCK_PORT)


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-4000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-4000:])
        sys.exit(1)
    return p


def write_env(content):
    os.makedirs(STAGE, exist_ok=True)
    with open(STAGE + "/.env", "w", encoding="utf-8") as f:
        f.write(content)


def start_app():
    sh(["docker", "rm", "-f", RUN], check=False)
    sh(["docker", "run", "-d", "--name", RUN,
        "-v", STAGE + ":/app/envdir",
        "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app/app.jar:ro",
        "-w", "/app/envdir",
        "-p", HOST_PORT + ":7070",
        "eclipse-temurin:21", "java", "-jar", "/app/app.jar"])


def wait_started():
    deadline = time.time() + 120
    while time.time() < deadline:
        logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
        if "Tomcat started on port" in logs:
            time.sleep(2)
            return True
        time.sleep(2)
    return False


def call_chat():
    base = "http://127.0.0.1:" + HOST_PORT
    q = urllib.parse.quote("你是谁")
    r = urllib.request.urlopen(base + "/hello/chat?message=" + q, timeout=90)
    return r.status, r.read().decode("utf-8")


srv = start_mock(MOCK_PORT)
print("mock up on", MOCK_PORT)

sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "package"], timeout=1800)
print("build ok (dotenv-java + .env-driven yml)")

# ---- Phase A ----
write_env(DOTENV_A)
start_app()
if not wait_started():
    print("A FAIL: app not ready")
    sys.exit(1)
status, body = call_chat()
print("[A][sync] HTTP %d | body: %s" % (status, body))
print("[A] mock saw model:", LAST_REQ.get("model"))
assert LAST_REQ.get("model") == "deepseek-chat", "model not from .env"
print("[A] PASS")

# ---- Phase B: switch model ----
write_env(DOTENV_B)
start_app()
if not wait_started():
    print("B FAIL: app not ready")
    sys.exit(1)
status, body = call_chat()
print("[B][sync] HTTP %d | body: %s" % (status, body))
print("[B] mock saw model:", LAST_REQ.get("model"))
assert LAST_REQ.get("model") == "qwq-plus", "model switch failed"
print("[B] PASS")

# ---- Phase C: no .env ----
# Real behavior (verified): app STILL starts (unresolvable placeholder is
# treated as unset property), but the first call blows up at request time
# with "Not enough variable values available to expand 'OPENAI_BASE_URL'".
os.remove(STAGE + "/.env")
start_app()
if not wait_started():
    print("C FAIL: app did not start (unexpected)")
    sys.exit(1)
print("[C] app started even WITHOUT .env")
try:
    status, body = call_chat()
    print("[C][sync] HTTP %d | body: %s" % (status, body))
    print("C FAIL: expected the call to fail")
    sys.exit(1)
except urllib.error.HTTPError as e:
    print("[C][sync] HTTP %d | body: %s" % (e.code, e.read().decode("utf-8", "replace")))
print("[C] mock saw request:", dict(LAST_REQ))
logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
hit = None
for line in logs.splitlines():
    if "Not enough variable values available to expand" in line and "ERROR" in line:
        hit = line.strip()
        break
print("[C] failure line:", hit)
if hit is None:
    print("C FAIL: expected expand error in logs")
    sys.exit(1)
print("[C] PASS")

sh(["docker", "rm", "-f", RUN], check=False)
print("ALL DONE")

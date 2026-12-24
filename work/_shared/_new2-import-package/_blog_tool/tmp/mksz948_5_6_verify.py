# -*- coding: utf-8 -*-
"""Lesson 5-6 e2e test: integrate Qwen (DashScope compatible mode) via .env.
Phase A: base-url WITHOUT /v1, model=qwen-plus -> 200, mock path
         /v1/chat/completions (Spring AI appends /v1/chat/completions).
Phase B: base-url WITH /v1 -> mock path /v1/v1/chat/completions -> real 404
         (reproduces the course 404 pitfall on DashScope).
Phase C: model=deepseek-v3 (Qwen-hosted DeepSeek), correct base-url -> 200."""
import subprocess, sys, io, time, os, urllib.request, urllib.parse

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_5_mock import start_mock, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
JAR = APP + "/target/mcp-client-1.0-SNAPSHOT.jar"
STAGE = TMP + "/mksz948_5-5_env"
RUN = "mksz948_boot_56"
MOCK_PORT = 28898
HOST_PORT = "27079"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


def write_env(base_url, model, key):
    os.makedirs(STAGE, exist_ok=True)
    with open(STAGE + "/.env", "w", encoding="utf-8") as f:
        f.write("OPENAI_API_KEY=%s\nOPENAI_BASE_URL=%s\nOPENAI_MODEL=%s\n"
                % (key, base_url, model))


def run_phase(name, base_url, model, key="sk-test-mock"):
    write_env(base_url, model, key)
    sh(["docker", "rm", "-f", RUN], check=False)
    sh(["docker", "run", "-d", "--name", RUN,
        "-v", STAGE + ":/app/envdir",
        "-v", JAR + ":/app/app.jar:ro",
        "-w", "/app/envdir",
        "-p", HOST_PORT + ":7070",
        "eclipse-temurin:21", "java", "-jar", "/app/app.jar"])
    deadline = time.time() + 120
    ok = False
    while time.time() < deadline:
        logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
        if "Tomcat started on port" in logs:
            ok = True
            break
        time.sleep(2)
    if not ok:
        print("[%s] APP NOT READY" % name)
        sys.exit(1)
    time.sleep(2)
    base = "http://127.0.0.1:" + HOST_PORT
    q = urllib.parse.quote("你是谁")
    body = ""
    try:
        r = urllib.request.urlopen(base + "/hello/chat?message=" + q, timeout=90)
        body = r.read().decode("utf-8")
        code = r.status
    except urllib.error.HTTPError as e:
        code = e.code
        body = e.read().decode("utf-8", "replace")
    print("[%s] base-url=%s model=%s" % (name, base_url, model))
    print("[%s] /hello/chat -> HTTP %d | body: %s" % (name, code, body[:200]))
    print("[%s] mock saw path=%s status=%s model=%s" % (
        name, LAST_REQ.get("path"), LAST_REQ.get("status"), LAST_REQ.get("model")))
    logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
    for line in logs.splitlines():
        if ("NonTransientAiException" in line or "404" in line and "ERROR" in line):
            print("[%s][ERR] %s" % (name, line.strip()[:220]))
            break
    sh(["docker", "rm", "-f", RUN], check=False)


srv = start_mock(MOCK_PORT)
print("mock up on", MOCK_PORT)
run_phase("A", "http://host.docker.internal:%d" % MOCK_PORT, "qwen-plus")
run_phase("B", "http://host.docker.internal:%d/v1" % MOCK_PORT, "qwen-plus")
run_phase("C", "http://host.docker.internal:%d" % MOCK_PORT, "deepseek-v3")
print("ALL DONE")

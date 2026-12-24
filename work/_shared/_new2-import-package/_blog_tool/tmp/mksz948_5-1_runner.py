# -*- coding: utf-8 -*-
"""Lesson 5-1 e2e test: Spring AI 1.0.0 openai starter -> DeepSeek-compatible
mock server. Build jar in maven container, run in temurin container with
AI_BASE_URL=http://host.docker.internal:28890, hit /hello/chat and verify."""
import subprocess, sys, io, time, os, urllib.request, urllib.parse, json

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_5_1_mock import start_mock, LAST_REQ

APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948_5-1_app"
M2 = r"D:/ai/video2text/_blog_tool/tmp/mksz948_m2repo"
RUN = "mksz948_boot_51"
HOST_PORT = "27070"
MOCK_PORT = 28890


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


sh(["docker", "rm", "-f", RUN], check=False)
srv = start_mock(MOCK_PORT)
print("mock up on", MOCK_PORT)

sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "package"], timeout=1200)
print("build ok")

sh(["docker", "run", "-d", "--name", RUN,
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app.jar:ro",
    "-p", HOST_PORT + ":7070",
    "-e", "AI_API_KEY=sk-test-mock",
    "-e", "AI_BASE_URL=http://host.docker.internal:28890",
    "eclipse-temurin:21", "java", "-jar", "/app.jar"])

base = "http://127.0.0.1:" + HOST_PORT
deadline = time.time() + 120
ready = False
while time.time() < deadline:
    try:
        urllib.request.urlopen(base + "/hello/chat?message=ping", timeout=2)
        ready = True
        break
    except urllib.error.HTTPError:
        ready = True
        break
    except Exception:
        time.sleep(2)
if not ready:
    print("APP NOT READY")
    sh(["docker", "logs", RUN])
    sys.exit(1)

q = urllib.parse.quote("你是谁")
r = urllib.request.urlopen(base + "/hello/chat?message=" + q, timeout=60)
body = r.read().decode("utf-8")
print("HTTP", r.status, "| body:", body)
print("mock saw system prompt:", LAST_REQ.get("has_system"))
print("mock saw system content:", LAST_REQ.get("system"))
print("mock saw user message:", LAST_REQ.get("user"))

logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
for line in logs.splitlines():
    if "Tomcat started" in line:
        print("LOG>", line.strip())
        break

sh(["docker", "rm", "-f", RUN], check=False)
print("teardown done")

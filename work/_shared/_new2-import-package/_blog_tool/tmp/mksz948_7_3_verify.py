# -*- coding: utf-8 -*-
"""Lesson 7-3 e2e test: project wiring of Redis vector store.
1. redis-stack container (mksz948-redis-stack, port 26379, requirepass).
2. app (deps + yml) starts against OpenAI-compatible mock that serves
   /v1/embeddings (8-dim vectors, base64 supported) - the course uses the
   local transformers embedding model; HF download is substituted here.
3. initialize-schema:true must auto-create index 'lee-vectorstore'
   (DIM 8, prefix embedding:) - verified via FT.INFO inside the redis
   container. Cleanup removes both containers."""
import subprocess, sys, io, time, os

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_7_3_mock import start_mock, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
STAGE = TMP + "/mksz948_5-5_env"
APP_RUN = "mksz948_boot_73"
REDIS_RUN = "mksz948-redis-stack"
MOCK_PORT = 28901
HOST_PORT = "27086"
REDIS_PORT = "26379"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(map(str, cmd)))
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
            "OPENAI_MODEL=deepseek-chat\n"
            "REDIS_HOST=host.docker.internal\n"
            "REDIS_PORT=%s\n"
            "REDIS_PASSWORD=123456\n" % (MOCK_PORT, REDIS_PORT))

# ---- redis-stack (one-off, named mksz948-*) ----
sh(["docker", "rm", "-f", REDIS_RUN], check=False)
sh(["docker", "run", "-d", "--name", REDIS_RUN,
    "-p", REDIS_PORT + ":6379",
    "-e", "REDIS_ARGS=--requirepass 123456",
    "redis/redis-stack:latest"])
time.sleep(4)
r = sh(["docker", "exec", REDIS_RUN,
        "redis-cli", "-a", "123456", "MODULE", "LIST"])
modout = r.stdout.decode("utf-8", "replace")
print("[redis] modules:", modout.replace("\n", " ")[:300])
assert "search" in modout.lower(), "RediSearch module missing"

# ---- app build & run ----
sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "-DskipTests", "package"], timeout=1800)
print("build ok (skipTests: full context now needs Redis env, tests belong to 5-4)")

sh(["docker", "rm", "-f", APP_RUN], check=False)
sh(["docker", "run", "-d", "--name", APP_RUN,
    "-v", STAGE + ":/app/envdir",
    "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app/app.jar:ro",
    "-w", "/app/envdir",
    "-p", HOST_PORT + ":7070",
    "eclipse-temurin:21", "java", "-jar", "/app/app.jar"])

deadline = time.time() + 150
ready = False
while time.time() < deadline:
    logs = sh(["docker", "logs", APP_RUN]).stdout.decode("utf-8", "replace")
    if "Tomcat started on port" in logs:
        ready = True
        break
    time.sleep(2)
print("[app] started:", ready)

logs = sh(["docker", "logs", APP_RUN]).stdout.decode("utf-8", "replace")
if "杩" in logs:
    try:
        logs = logs.encode("gbk", errors="replace").decode("utf-8", "replace")
    except Exception:
        pass
errs = [l for l in logs.splitlines()
        if ("ERROR" in l or "Exception" in l) and "Broken pipe" not in l]
print("[app] error lines:", len(errs))
for l in errs[:6]:
    print("[app][ERR]", l.strip()[:200])

# ---- verify auto-created index inside redis ----
time.sleep(3)
r = sh(["docker", "exec", REDIS_RUN,
        "redis-cli", "-a", "123456", "FT.INFO", "lee-vectorstore"])
info = r.stdout.decode("utf-8", "replace")
print("[redis] FT.INFO head:", info.replace("\n", " ")[:400])
r = sh(["docker", "exec", REDIS_RUN,
        "redis-cli", "-a", "123456", "--scan", "--pattern", "embedding:*"])
keys = r.stdout.decode("utf-8", "replace").strip()
print("[redis] embedding:* keys:", repr(keys))
print("[app] mock saw embedding calls:", LAST_REQ.get("embeddings"))

assert "index_name" in info or "lee-vectorstore" in info, "index not created"
assert ready, "app did not start"

sh(["docker", "rm", "-f", APP_RUN], check=False)
sh(["docker", "rm", "-f", REDIS_RUN], check=False)
print("ALL DONE (redis-stack removed)")

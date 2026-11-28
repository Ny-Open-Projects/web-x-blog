# -*- coding: utf-8 -*-
"""Lesson 7-4 e2e test: multipart upload -> TextReader -> LeeResult.
Runs against redis-stack (vector config active) + OpenAI-compatible mock.
Asserts: HTTP 200, LeeResult JSON {status:200, msg:OK}, data documents
carry the file text and metadata fileName = uploaded name."""
import subprocess, sys, io, time, os, http.client, json

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_7_3_mock import start_mock, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
STAGE = TMP + "/mksz948_5-5_env"
DOC = TMP + "/mksz948_7_4_doc/staff-handbook.txt"
RUN = "mksz948_boot_74"
REDIS_RUN = "mksz948-redis-stack"
MOCK_PORT = 28901
HOST_PORT = "27087"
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
with open(STAGE + "/.env", "w", encoding="utf-8") as f:
    f.write("OPENAI_API_KEY=sk-test-mock\n"
            "OPENAI_BASE_URL=http://host.docker.internal:%d\n"
            "OPENAI_MODEL=deepseek-chat\n"
            "REDIS_HOST=host.docker.internal\n"
            "REDIS_PORT=%s\n"
            "REDIS_PASSWORD=123456\n" % (MOCK_PORT, REDIS_PORT))

sh(["docker", "rm", "-f", REDIS_RUN], check=False)
sh(["docker", "run", "-d", "--name", REDIS_RUN,
    "-p", REDIS_PORT + ":6379",
    "-e", "REDIS_ARGS=--requirepass 123456",
    "redis/redis-stack:latest"])
time.sleep(4)

sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "-DskipTests", "package"], timeout=1800)
print("build ok (skipTests)")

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

# --- multipart upload of the txt handbook ---
with open(DOC, "rb") as f:
    content = f.read()
boundary = "----mksz948boundary"
part = ("--%s\r\n"
        "Content-Disposition: form-data; name=\"file\"; "
        "filename=\"staff-handbook.txt\"\r\n"
        "Content-Type: text/plain\r\n\r\n" % boundary).encode("utf-8")
body = part + content + ("\r\n--%s--\r\n" % boundary).encode("utf-8")

conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=30)
conn.request("POST", "/rag/uploadRagDoc", body=body, headers={
    "Content-Type": "multipart/form-data; boundary=%s" % boundary,
    "Content-Length": str(len(body)),
})
resp = conn.getresponse()
raw = resp.read().decode("utf-8", "replace")
print("[POST] /rag/uploadRagDoc -> HTTP %d" % resp.status)
print("[RESP] %s" % raw[:600])
conn.close()

data = json.loads(raw)
print("[ASSERT] status=%s msg=%s | data docs=%d" % (
    data.get("status"), data.get("msg"), len(data.get("data") or [])))
docs = data.get("data") or []
texts = " ".join((d.get("text") or "") for d in docs)
metas = " ".join(json.dumps(d.get("metadata") or {}, ensure_ascii=False) for d in docs)
print("[ASSERT] content fragment in text:", "入职满一年" in texts and "五天年假" in texts)
print("[ASSERT] fileName metadata:", "staff-handbook.txt" in metas)

# backend stdout shows the documentList debug print
logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
if "杩" in logs:
    try:
        logs = logs.encode("gbk", errors="replace").decode("utf-8", "replace")
    except Exception:
        pass
dbg = [l for l in logs.splitlines() if "documentList" in l]
print("[LOG] documentList lines: %d" % len(dbg))
for l in dbg[:2]:
    print("[LOG]", l[:200])

assert resp.status == 200
assert data.get("status") == 200 and data.get("msg") == "OK"
assert len(docs) >= 1
assert "入职满一年" in texts
assert "staff-handbook.txt" in metas
print("PASS all phases")

sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "rm", "-f", REDIS_RUN], check=False)
print("ALL DONE (containers removed)")

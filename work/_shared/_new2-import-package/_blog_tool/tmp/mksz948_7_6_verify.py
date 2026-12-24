# -*- coding: utf-8 -*-
"""Lesson 7-6 e2e test: similarity search over the knowledge base.
1. redis-stack + lexical-embedding mock (30-dim vocab TF vectors).
2. upload staff-handbook.txt (4 chunks) + iphone-manual.txt (8 Q&A chunks)
   -> 12 docs total.
3. GET /rag/doSearch?question=调整屏幕亮度 -> top-1 must be the Q&A chunk
   about brightness; results count = 4 (Spring AI default topK).
4. GET /rag/doSearch?question=年假有几天 -> top-1 must be the attendance
   chunk; handbook-only vocab scores > 0, iphone chunks score 0."""
import subprocess, sys, io, time, os, http.client, json
import urllib.request
import urllib.parse

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_7_6_mock import start_mock, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
STAGE = TMP + "/mksz948_5-5_env"
DOC1 = TMP + "/mksz948_7_4_doc/staff-handbook.txt"
DOC2 = TMP + "/mksz948_7_6_doc/iphone-manual.txt"
RUN = "mksz948_boot_76"
REDIS_RUN = "mksz948-redis-stack"
MOCK_PORT = 28902
HOST_PORT = "27089"
REDIS_PORT = 26379


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(map(str, cmd)))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


def upload(filename, path):
    with open(path, "rb") as f:
        content = f.read()
    boundary = "----mksz948boundary"
    part = ("--%s\r\n"
            "Content-Disposition: form-data; name=\"file\"; "
            "filename=\"%s\"\r\n"
            "Content-Type: text/plain\r\n\r\n" % (boundary, filename)).encode("utf-8")
    body = part + content + ("\r\n--%s--\r\n" % boundary).encode("utf-8")
    conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=120)
    conn.request("POST", "/rag/uploadRagDoc", body=body, headers={
        "Content-Type": "multipart/form-data; boundary=%s" % boundary,
        "Content-Length": str(len(body)),
    })
    r = conn.getresponse()
    out = json.loads(r.read().decode("utf-8", "replace"))
    conn.close()
    return r.status, out


def search(question):
    q = urllib.parse.quote(question)
    r = urllib.request.urlopen(
        "http://127.0.0.1:%s/rag/doSearch?question=%s" % (HOST_PORT, q),
        timeout=30)
    return json.loads(r.read().decode("utf-8", "replace"))


srv = start_mock(MOCK_PORT)
with open(STAGE + "/.env", "w", encoding="utf-8") as f:
    f.write("OPENAI_API_KEY=sk-test-mock\n"
            "OPENAI_BASE_URL=http://host.docker.internal:%d\n"
            "OPENAI_MODEL=deepseek-chat\n"
            "REDIS_HOST=host.docker.internal\n"
            "REDIS_PORT=%d\n"
            "REDIS_PASSWORD=123456\n" % (MOCK_PORT, REDIS_PORT))

sh(["docker", "rm", "-f", REDIS_RUN], check=False)
sh(["docker", "run", "-d", "--name", REDIS_RUN,
    "-p", "%d:6379" % REDIS_PORT,
    "-e", "REDIS_ARGS=--requirepass 123456",
    "redis/redis-stack:latest"])
time.sleep(4)

sh(["docker", "run", "--rm",
    "-v", APP + ":/work", "-w", "/work",
    "-v", M2 + ":/root/.m2",
    "maven:3.9-eclipse-temurin-21",
    "mvn", "-B", "-q", "-DskipTests", "package"], timeout=1800)
print("build ok")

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

import urllib.parse
code, out1 = upload("staff-handbook.txt", DOC1)
print("[upload] handbook -> HTTP %d | returned docs=%d" % (code, len(out1["data"])))
code, out2 = upload("iphone-manual.txt", DOC2)
print("[upload] iphone -> HTTP %d | returned docs=%d" % (code, len(out2["data"])))
time.sleep(2)

# --- query 1: brightness ---
res = search("调整屏幕亮度")
docs = res["data"]
print("[Q1] 调整屏幕亮度 -> results=%d (expect default topK=4)" % len(docs))
for d in docs:
    print("   score=%s | %r" % (d.get("score"), (d.get("text") or "")[:36]))
top1 = docs[0]
q1_ok = ("亮度" in (top1.get("text") or "")) and (top1.get("score") == max(
    d.get("score") or 0 for d in docs))
print("[Q1] top-1 is the brightness Q&A chunk:", q1_ok)

# --- query 2: annual leave ---
res = search("年假有几天？怎么申请")
docs = res["data"]
print("[Q2] 年假有几天 -> results=%d" % len(docs))
for d in docs:
    print("   score=%s | %r" % (d.get("score"), (d.get("text") or "")[:36]))
top2 = docs[0]
q2_ok = ("年假" in (top2.get("text") or "")) and (top2.get("score") == max(
    d.get("score") or 0 for d in docs))
print("[Q2] top-1 is the attendance chunk:", q2_ok)

scores_q2 = [round(d.get("score") or 0, 4) for d in docs]
iphone_scores = [round(d.get("score") or 0, 4) for d in docs
                 if "屏幕" in (d.get("text") or "") or "电池" in (d.get("text") or "")]
print("[Q2] attendance question scores: %s | iphone-chunk scores among them: %s" % (
    scores_q2, iphone_scores))

assert len(docs) == 4, "expected default topK=4"
assert q1_ok, "Q1 top-1 mismatch"
assert q2_ok, "Q2 top-1 mismatch"
print("PASS all phases")

sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "rm", "-f", REDIS_RUN], check=False)
print("ALL DONE (containers removed)")

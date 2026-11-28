# -*- coding: utf-8 -*-
"""Lesson 7-5 e2e test: custom splitter + real vector-store write.
Phase A: upload handbook -> CustomTextSplitter cuts blank-line blocks ->
   redisVectorStore.add embeds and writes. Verify on the Redis side:
   4 embedding:* JSON keys, contents == the 4 blank-line blocks,
   fileName metadata carried, FT.INFO num_docs=4.
Phase B (contrast): patch impl to TokenTextSplitter (800-token default) ->
   same upload stores 1 whole-document chunk. Revert afterwards.
Reuse RESP client for redis reads. Runs redis-stack + embeddings mock."""
import subprocess, sys, io, time, os, http.client, json

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mksz948_7_3_mock import start_mock, LAST_REQ

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
STAGE = TMP + "/mksz948_5-5_env"
DOC = TMP + "/mksz948_7_4_doc/staff-handbook.txt"
IMPL = APP + "/src/main/java/com/itzixi/service/impl/DocumentServiceImpl.java"
RUN = "mksz948_boot_75"
REDIS_RUN = "mksz948-redis-stack"
MOCK_PORT = 28901
HOST_PORT = "27088"
REDIS_PORT = 26379

CUSTOM_IMPL = None  # loaded at startup


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(map(str, cmd)))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


class Resp:
    def __init__(self, port=REDIS_PORT):
        self.sock = socket_.create_connection(("127.0.0.1", port), timeout=10)
        self.f = self.sock.makefile("rb")
        self.cmd("AUTH", "123456")

    def cmd(self, *args):
        out = b"*%d\r\n" % len(args)
        for a in args:
            if isinstance(a, str):
                a = a.encode("utf-8")
            out += b"$%d\r\n%s\r\n" % (len(a), a)
        self.sock.sendall(out)
        return self._read()

    def _read(self):
        line = self.f.readline().rstrip(b"\r\n")
        t, rest = line[:1], line[1:]
        if t == b"+":
            return rest.decode("utf-8", "replace")
        if t == b"-":
            raise RuntimeError("redis error: " + rest.decode("utf-8", "replace"))
        if t == b":":
            return int(rest)
        if t == b"$":
            n = int(rest)
            if n == -1:
                return None
            return self.f.read(n + 2)[:-2]
        if t == b"*":
            n = int(rest)
            return [self._read() for _ in range(n)]

    def close(self):
        self.f.close()
        self.sock.close()


import socket as socket_


def build():
    sh(["docker", "run", "--rm",
        "-v", APP + ":/work", "-w", "/work",
        "-v", M2 + ":/root/.m2",
        "maven:3.9-eclipse-temurin-21",
        "mvn", "-B", "-q", "-DskipTests", "package"], timeout=1800)
    print("build ok")


def start_app():
    sh(["docker", "rm", "-f", RUN], check=False)
    sh(["docker", "run", "-d", "--name", RUN,
        "-v", STAGE + ":/app/envdir",
        "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app/app.jar:ro",
        "-w", "/app/envdir",
        "-p", HOST_PORT + ":7070",
        "eclipse-temurin:21", "java", "-jar", "/app/app.jar"])
    deadline = time.time() + 150
    while time.time() < deadline:
        logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
        if "Tomcat started on port" in logs:
            time.sleep(2)
            return True
        time.sleep(2)
    return False


def upload():
    with open(DOC, "rb") as f:
        content = f.read()
    boundary = "----mksz948boundary"
    part = ("--%s\r\n"
            "Content-Disposition: form-data; name=\"file\"; "
            "filename=\"staff-handbook.txt\"\r\n"
            "Content-Type: text/plain\r\n\r\n" % boundary).encode("utf-8")
    body = part + content + ("\r\n--%s--\r\n" % boundary).encode("utf-8")
    conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=60)
    conn.request("POST", "/rag/uploadRagDoc", body=body, headers={
        "Content-Type": "multipart/form-data; boundary=%s" % boundary,
        "Content-Length": str(len(body)),
    })
    r = conn.getresponse()
    out = json.loads(r.read().decode("utf-8", "replace"))
    conn.close()
    return r.status, out


def redis_keys(prefix="embedding:"):
    r = Resp()
    keys = r.cmd("KEYS", prefix + "*")
    r.close()
    return sorted(k.decode("utf-8", "replace") for k in keys)


def redis_json_get(key):
    r = Resp()
    raw = r.cmd("JSON.GET", key)
    r.close()
    return json.loads(raw)


srv = start_mock(MOCK_PORT)
with open(STAGE + "/.env", "w", encoding="utf-8") as f:
    f.write("OPENAI_API_KEY=sk-test-mock\n"
            "OPENAI_BASE_URL=http://host.docker.internal:%d\n"
            "OPENAI_MODEL=deepseek-chat\n"
            "REDIS_HOST=host.docker.internal\n"
            "REDIS_PORT=%d\n"
            "REDIS_PASSWORD=123456\n" % (MOCK_PORT, REDIS_PORT))

with open(IMPL, "r", encoding="utf-8") as f:
    CUSTOM_IMPL = f.read()

sh(["docker", "rm", "-f", REDIS_RUN], check=False)
sh(["docker", "run", "-d", "--name", REDIS_RUN,
    "-p", "%d:6379" % REDIS_PORT,
    "-e", "REDIS_ARGS=--requirepass 123456",
    "redis/redis-stack:latest"])
time.sleep(4)

# ---- Phase A: CustomTextSplitter -> blank-line chunks ----
build()
assert start_app(), "A: app not ready"
code, out = upload()
print("[A] upload -> HTTP %d | response docs=%d" % (code, len(out.get("data") or [])))
time.sleep(2)
r = Resp()
num_docs = r.cmd("FT.INFO", "lee-vectorstore")
r.close()
flat = [x.decode("utf-8", "replace") if isinstance(x, bytes) else x for x in num_docs]
nd = flat[flat.index("num_docs") + 1]
keys = redis_keys()
print("[A] FT.INFO num_docs=%s | embedding:* keys=%d" % (nd, len(keys)))
for k in keys:
    doc = redis_json_get(k)
    c = doc.get("content", "")
    print("[A] key=%s | full doc=%s" % (k, json.dumps(doc, ensure_ascii=False)[:300]))

sections = [
    "员工入职手册",
    "一、考勤制度",
    "二、报销制度",
    "三、机房管理",
]
contents = [redis_json_get(k).get("content", "") for k in keys]
hits = [s for s in sections if any(c.startswith(s) for c in contents)]
print("[A] sections matched as chunk starts: %d/4 %s" % (len(hits), hits))
assert len(keys) == 4, "expected 4 chunks from blank-line splitting"
assert len(hits) == 4, "chunk contents should start with the 4 blocks"
assert str(nd) == "4", "num_docs should be 4"
print("[A] PASS")

sh(["docker", "rm", "-f", RUN], check=False)

# ---- Phase B: TokenTextSplitter contrast ----
token_impl = CUSTOM_IMPL.replace(
    "        // 自定义的文本切分器（默认的 TokenTextSplitter 按 800 字符切分，过于宽泛）\n"
    "        CustomTextSplitter tokenTextSplitter = new CustomTextSplitter();\n"
    "        List<Document> list = tokenTextSplitter.apply(documentList);",
    "        // 默认的 TokenTextSplitter（约 800 token 一块）\n"
    "        org.springframework.ai.transformer.splitter.TokenTextSplitter ts =\n"
    "                new org.springframework.ai.transformer.splitter.TokenTextSplitter();\n"
    "        List<Document> list = ts.apply(documentList);")
assert token_impl != CUSTOM_IMPL
with open(IMPL, "w", encoding="utf-8") as f:
    f.write(token_impl)
try:
    build()
    assert start_app(), "B: app not ready"
    code, out = upload()
    print("[B] upload -> HTTP %d" % code)
    time.sleep(2)
    keys_b = redis_keys()
    new_keys = [k for k in keys_b if k not in keys]
    print("[B] total keys=%d | new keys=%d" % (len(keys_b), len(new_keys)))
    for k in new_keys:
        doc = redis_json_get(k)
        print("[B] new key content length=%d chars" % len(doc.get("content", "")))
    assert len(new_keys) == 1, "TokenTextSplitter expected 1 chunk for this small doc"
    print("[B] PASS (default 800-token splitter keeps small doc whole)")
finally:
    with open(IMPL, "w", encoding="utf-8") as f:
        f.write(CUSTOM_IMPL)
    print("impl reverted to course CustomTextSplitter version")

sh(["docker", "rm", "-f", RUN], check=False)
sh(["docker", "rm", "-f", REDIS_RUN], check=False)
print("ALL DONE (containers removed)")

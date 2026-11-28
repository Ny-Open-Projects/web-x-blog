# -*- coding: utf-8 -*-
"""Lesson 6-5 e2e test: CORS for SSE (v2).
Phase A (CorsConfig REMOVED): request with browser Origin header -> 200 but
   NO Access-Control-Allow-Origin -> browser blocks (reproduces lesson 6-4).
Phase B (with CorsConfig, website.domain=http://10.0.0.8:5501):
   B1 matching Origin -> ACAO header present;
   B2 wrong Origin -> 403 Invalid CORS request (course: '域名不对还是报错');
   B3 OPTIONS preflight -> 200 + ACAO + Access-Control-Max-Age: 3600.
Phase C: allowedOrigins('*') + allowCredentials(true): where does Spring 6.2
   complain? (startup vs first request)"""
import subprocess, sys, io, time, os, shutil, http.client

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

TMP = os.path.dirname(os.path.abspath(__file__))
APP = TMP + "/mksz948_5-3_app"
M2 = TMP + "/mksz948_m2repo"
CORS = APP + "/src/main/java/com/itzixi/CorsConfig.java"
RUN = "mksz948_boot_65"
HOST_PORT = "27082"
ORIGIN_OK = "http://10.0.0.8:5501"
ORIGIN_BAD = "http://10.0.0.1:5501"


def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p


def build():
    sh(["docker", "run", "--rm",
        "-v", APP + ":/work", "-w", "/work",
        "-v", M2 + ":/root/.m2",
        "maven:3.9-eclipse-temurin-21",
        "mvn", "-B", "-q", "package"], timeout=1800)
    print("build ok")


def start():
    sh(["docker", "rm", "-f", RUN], check=False)
    sh(["docker", "run", "-d", "--name", RUN,
        "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app/app.jar:ro",
        "-w", "/app",
        "-p", HOST_PORT + ":7070",
        "eclipse-temurin:21", "java", "-jar", "/app/app.jar"])
    deadline = time.time() + 60
    while time.time() < deadline:
        logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
        if "Tomcat started on port" in logs:
            time.sleep(2)
            return True
        time.sleep(2)
    return False


def get(path, origin=None, method="GET", extra=None):
    conn = http.client.HTTPConnection("127.0.0.1", int(HOST_PORT), timeout=15)
    headers = {}
    if origin:
        headers["Origin"] = origin
    if extra:
        headers.update(extra)
    conn.request(method, path, headers=headers)
    r = conn.getresponse()
    body = r.read().decode("utf-8", "replace")
    hdrs = {k.lower(): v for k, v in r.getheaders()}
    conn.close()
    return r.status, hdrs, body


sh(["docker", "rm", "-f", RUN], check=False)  # release jar lock from any stale run


def dump_logs(tag):
    logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
    if "杩" in logs or "寮" in logs:
        try:
            logs = logs.encode("gbk", errors="replace").decode("utf-8", errors="replace")
        except Exception:
            pass
    for line in logs.splitlines():
        if any(k in line for k in ("SSE连接创建成功", "SSE异常", "SSE连接被移除",
                                   "IllegalArgumentException", "allowCredentials",
                                   "Application run failed")):
            print(tag, line.strip()[:200])
    return logs


with open(CORS, "r", encoding="utf-8") as f:
    CORS_ORIGINAL = f.read()

# ---------- Phase A: no CorsConfig at all ----------
os.remove(CORS)
try:
    build()
    assert start(), "A: app not ready"
    st, h, b = get("/sse/sendMessage?userId=x&message=hi", origin=ORIGIN_OK)
    print("[A] no-cors-config + Origin -> HTTP", st,
          "| has ACAO:", "access-control-allow-origin" in h,
          "| body:", b)
    assert "access-control-allow-origin" not in h, "A: unexpected ACAO without config"
    dump_logs("[A log]")
finally:
    with open(CORS, "w", encoding="utf-8") as f:
        f.write(CORS_ORIGINAL)
sh(["docker", "rm", "-f", RUN], check=False)

# ---------- Phase B: with CorsConfig ----------
build()
assert start(), "B: app not ready"
st1, h1, b1 = get("/sse/sendMessage?userId=h5user&message=hello", origin=ORIGIN_OK)
print("[B1] matching Origin -> HTTP", st1,
      "| ACAO:", h1.get("access-control-allow-origin"),
      "| ACAC:", h1.get("access-control-allow-credentials"),
      "| body:", b1)

st2, h2, b2 = get("/sse/sendMessage?userId=h5user&message=hello", origin=ORIGIN_BAD)
print("[B2] wrong Origin -> HTTP", st2, "| has ACAO:",
      "access-control-allow-origin" in h2, "| body:", b2[:80])

st3, h3, b3 = get("/sse/sendMessage", origin=ORIGIN_OK, method="OPTIONS",
                  extra={"Access-Control-Request-Method": "GET"})
print("[B3] preflight -> HTTP", st3,
      "| ACAO:", h3.get("access-control-allow-origin"),
      "| Max-Age:", h3.get("access-control-max-age"),
      "| Methods:", h3.get("access-control-allow-methods"))
dump_logs("[B log]")
sh(["docker", "rm", "-f", RUN], check=False)

# ---------- Phase C: allowedOrigins('*') + credentials ----------
try:
    patched = CORS_ORIGINAL.replace(".allowedOrigins(domain)",
                                    '.allowedOrigins("*")')
    assert patched != CORS_ORIGINAL
    with open(CORS, "w", encoding="utf-8") as f:
        f.write(patched)
    build()
    started = start()
    print("[C] app started:", started)
    if started:
        stc, hc, bc = get("/sse/sendMessage?userId=x&message=hi", origin=ORIGIN_OK)
        print("[C] request with Origin -> HTTP", stc,
              "| ACAO:", hc.get("access-control-allow-origin"), "| body:", bc[:120])
    logs = dump_logs("[C log]")
    hit = any(("allowCredentials" in l and "*" in l) or
              "IllegalArgumentException" in l for l in logs.splitlines())
    print("[C] restriction/error found in logs:", hit)
finally:
    with open(CORS, "w", encoding="utf-8") as f:
        f.write(CORS_ORIGINAL)
    print("CorsConfig reverted to course version")

sh(["docker", "rm", "-f", RUN], check=False)
print("ALL DONE")

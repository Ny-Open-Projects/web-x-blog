# -*- coding: utf-8 -*-
"""Lesson 4-4 test: multi-profile config.
Main application.yml holds common config + spring.profiles.active.
application-dev.yml -> port 9090; application-prod.yml -> port 9999.
Verify: active-profile log line, Tomcat port switch, HTTP 200."""
import subprocess, sys, io, time, os, urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948_4-3_app"  # reuse same app
RES = os.path.join(APP, "src", "main", "resources")
M2 = r"D:/ai/video2text/_blog_tool/tmp/mksz948_m2repo"
RUN = "mksz948_boot_44"

MAIN_TPL = """spring:
  application:
    name: spring-ai-mcp-client
  profiles:
    active: {active}

logging:
  level:
    root: info
"""
DEV_YML = """server:
  port: 9090
"""
PROD_YML = """server:
  port: 9999
"""

def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p

def w(path, text):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)

def build_and_run(active, hostport):
    w(os.path.join(RES, "application.yml"), MAIN_TPL.format(active=active))
    w(os.path.join(RES, "application-dev.yml"), DEV_YML)
    w(os.path.join(RES, "application-prod.yml"), PROD_YML)
    sh(["docker", "run", "--rm",
        "-v", APP + ":/work", "-w", "/work",
        "-v", M2 + ":/root/.m2",
        "maven:3.9-eclipse-temurin-21",
        "mvn", "-B", "-q", "package"], timeout=900)
    print("build ok for active=%s" % active)
    sh(["docker", "rm", "-f", RUN], check=False)
    sh(["docker", "run", "-d", "--name", RUN,
        "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app.jar:ro",
        "-p", "29090:9090" if active=="dev" else "29999:9999",
        "eclipse-temurin:21", "java", "-jar", "/app.jar"])
    deadline = time.time() + 120
    ok = False
    while time.time() < deadline:
        try:
            urllib.request.urlopen("http://127.0.0.1:" + hostport + "/hello/world", timeout=2)
            ok = True
            break
        except Exception:
            time.sleep(2)
    if not ok:
        print("APP NOT READY for", active)
        sys.exit(1)
    time.sleep(1)
    logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
    for line in logs.splitlines():
        if "profile is active" in line or "profile" in line.lower() and "active" in line.lower():
            print("LOG>", line.strip())
            break
    for line in logs.splitlines():
        if "Tomcat started" in line:
            print("LOG>", line.strip())
            break
    r = urllib.request.urlopen("http://127.0.0.1:" + hostport + "/hello/world", timeout=5)
    print("GET %s/hello/world ->" % hostport, r.status, repr(r.read().decode("utf-8")))
    sh(["docker", "rm", "-f", RUN], check=False)

os.makedirs(M2, exist_ok=True)
os.makedirs(RES, exist_ok=True)
print("=== active=dev (expect port 9090) ===")
build_and_run("dev", "29090")
print()
print("=== active=prod (expect port 9999) ===")
build_and_run("prod", "29999")
print("teardown done")

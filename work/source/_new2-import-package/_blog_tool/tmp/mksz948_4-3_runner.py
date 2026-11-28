# -*- coding: utf-8 -*-
"""Lesson 4-3 test: application.yml drives port/name/log-level.
Phase A: port 7070, log info -> verify endpoint on 7070, nothing on 8080, count log lines.
Phase B: log root: debug -> count log lines again for comparison."""
import subprocess, sys, io, time, os, urllib.request, urllib.error

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

APP = r"D:/ai/video2text/_blog_tool/tmp/mksz948_4-3_app"
M2 = r"D:/ai/video2text/_blog_tool/tmp/mksz948_m2repo"
RUN = "mksz948_boot_43"

YML_INFO = """server:
  port: 7070

spring:
  application:
    name: spring-ai-mcp-client

logging:
  level:
    root: info
"""
YML_DEBUG = YML_INFO.replace("root: info", "root: debug")

def sh(cmd, check=True, timeout=None):
    p = subprocess.run(cmd, capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print("STDOUT:", p.stdout.decode("utf-8", "replace")[-3000:])
        print("STDERR:", p.stderr.decode("utf-8", "replace")[-3000:])
        sys.exit(1)
    return p

def write_yml(text):
    with open(os.path.join(APP, "src", "main", "resources", "application.yml"), "w",
              encoding="utf-8", newline="\n") as f:
        f.write(text)

def build():
    sh(["docker", "run", "--rm",
        "-v", APP + ":/work", "-w", "/work",
        "-v", M2 + ":/root/.m2",
        "maven:3.9-eclipse-temurin-21",
        "mvn", "-B", "-q", "package"], timeout=900)
    print("build ok")

def run_and_probe(tag):
    sh(["docker", "rm", "-f", RUN], check=False)
    sh(["docker", "run", "-d", "--name", RUN,
        "-v", APP + "/target/mcp-client-1.0-SNAPSHOT.jar:/app.jar:ro",
        "-p", "27070:7070",
        "eclipse-temurin:21", "java", "-jar", "/app.jar"])
    deadline = time.time() + 120
    ok = False
    while time.time() < deadline:
        try:
            urllib.request.urlopen("http://127.0.0.1:27070/hello/world", timeout=2)
            ok = True
            break
        except Exception:
            time.sleep(2)
    if not ok:
        print("APP NOT READY", tag)
        sys.exit(1)
    time.sleep(1)
    logs = sh(["docker", "logs", RUN]).stdout.decode("utf-8", "replace")
    n = len(logs.splitlines())
    for line in logs.splitlines():
        if "Tomcat started" in line:
            print("LOG>", line.strip())
    r = urllib.request.urlopen("http://127.0.0.1:27070/hello/world", timeout=5)
    print("GET 7070/hello/world ->", r.status, repr(r.read().decode("utf-8")))
    try:
        urllib.request.urlopen("http://127.0.0.1:8080/hello/world", timeout=3)
    except urllib.error.URLError as e:
        print("GET 8080/hello/world ->", e)
    print("startup log lines with root=%s: %d" % (tag, n))
    sh(["docker", "rm", "-f", RUN], check=False)

os.makedirs(M2, exist_ok=True)
os.makedirs(os.path.join(APP, "src", "main", "resources"), exist_ok=True)

print("=== Phase A: root=info, port 7070 ===")
write_yml(YML_INFO)
build()
run_and_probe("info")

print()
print("=== Phase B: root=debug ===")
write_yml(YML_DEBUG)
build()
run_and_probe("debug")
print("teardown done")
